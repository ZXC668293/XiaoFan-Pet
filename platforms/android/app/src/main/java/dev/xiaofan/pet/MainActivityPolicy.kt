package dev.xiaofan.pet

import java.io.File
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.atomic.AtomicLong

/**
 * Pure Kotlin single-instance launch guard & session audio file store.
 * Zero android.* dependencies so every lifecycle edge case can be verified on JVM.
 */
class MainActivityLaunchGuard {
    private val nextId = AtomicLong(1L)
    @Volatile
    private var activeInstanceId: Long? = null

    fun allocateInstanceId(): Long = nextId.getAndIncrement()

    /**
     * Never self-finish merely because !isTaskRoot: after an upgrade or process death,
     * Android may retain only system permission/settings pages in the old task with 0
     * live MainActivity instances. Deduplicate ONLY when another real live MainActivity
     * instance is already running in this process.
     */
    fun shouldFinishAsDuplicate(
        instanceId: Long,
        hasSavedState: Boolean,
        @Suppress("UNUSED_PARAMETER") isTaskRoot: Boolean,
        isLauncherIntent: Boolean,
    ): Boolean {
        if (hasSavedState || !isLauncherIntent) return false
        val existing = activeInstanceId
        return existing != null && existing != instanceId
    }

    fun shouldClearSessionOnCreate(hasSavedState: Boolean): Boolean {
        return !hasSavedState && activeInstanceId == null
    }

    fun onAccepted(instanceId: Long) {
        activeInstanceId = instanceId
    }

    fun shouldClearSessionOnDestroy(
        instanceId: Long,
        isFinishing: Boolean,
        earlyDuplicateFinish: Boolean,
    ): Boolean {
        if (!isFinishing || earlyDuplicateFinish) return false
        val existing = activeInstanceId
        return existing == null || existing == instanceId
    }

    fun onDestroyed(instanceId: Long) {
        if (activeInstanceId == instanceId) {
            activeInstanceId = null
        }
    }

    /**
     * Remove the task only when MainActivity is the task root so we never close
     * unrelated system settings or user tasks that happened to share a task stack.
     */
    fun shouldRemoveTaskOnStop(isTaskRoot: Boolean): Boolean = isTaskRoot

    fun activeId(): Long? = activeInstanceId
}

class SessionFileStore(
    private val maxFileBytes: Long = 50L * 1024L * 1024L,
    private val maxTotalBytes: Long = 150L * 1024L * 1024L,
) {
    private val tokenPattern = Regex("^[a-f0-9-]+\\.(?:mp3|wav|ogg|m4a|aac|flac|opus|webm)$")
    private val files = ConcurrentHashMap<String, File>()

    fun getFile(token: String): File? {
        if (!tokenPattern.matches(token)) return null
        val f = files[token] ?: return null
        if (f.isFile && f.canRead() && f.length() > 0L) return f
        files.remove(token, f)
        return null
    }

    fun totalActiveBytes(): Long {
        var sum = 0L
        val it = files.entries.iterator()
        while (it.hasNext()) {
            val e = it.next()
            val f = e.value
            if (f.isFile && f.canRead() && f.length() > 0L) {
                sum += f.length()
            } else {
                it.remove()
            }
        }
        return sum
    }

    fun registerAtomically(dir: File, token: String, tempFile: File): File? {
        if (!tokenPattern.matches(token)) {
            runCatching { tempFile.delete() }
            return null
        }
        val size = tempFile.length()
        if (!tempFile.isFile || size <= 0L || size > maxFileBytes) {
            runCatching { tempFile.delete() }
            return null
        }
        if (totalActiveBytes() + size > maxTotalBytes) {
            runCatching { tempFile.delete() }
            return null
        }
        if (!dir.exists()) dir.mkdirs()
        val dst = File(dir, token)
        if (dst.exists()) runCatching { dst.delete() }
        val moved = tempFile.renameTo(dst)
        if (!moved || !dst.isFile || dst.length() != size) {
            runCatching { tempFile.delete() }
            runCatching { dst.delete() }
            return null
        }
        files[token] = dst
        return dst
    }

    fun clearAll(vararg dirs: File) {
        files.clear()
        for (dir in dirs) {
            runCatching {
                if (dir.exists()) dir.deleteRecursively()
            }
        }
    }

    fun activeCount(): Int = files.size
}
