package dev.xiaofan.pet

import java.io.File
import java.nio.file.Files

// Standalone JVM regression test for MainActivityLaunchGuard & SessionFileStore.
fun main() {
    // ---- 1. MainActivityLaunchGuard tests ----
    val guard = MainActivityLaunchGuard()

    // 1a. Lingering system settings task (!isTaskRoot, 0 live MainActivity) MUST NOT self-finish!
    val id1 = guard.allocateInstanceId()
    check(
        !guard.shouldFinishAsDuplicate(
            instanceId = id1,
            hasSavedState = false,
            isTaskRoot = false,
            isLauncherIntent = true,
        ),
    ) { "Must not finish when no live MainActivity exists even if !isTaskRoot" }
    check(guard.shouldClearSessionOnCreate(hasSavedState = false))
    guard.onAccepted(id1)
    check(guard.activeId() == id1)

    // 1b. Repeated launch while id1 is genuinely alive MUST be rejected as duplicate without clearing session
    val idDup = guard.allocateInstanceId()
    check(
        guard.shouldFinishAsDuplicate(
            instanceId = idDup,
            hasSavedState = false,
            isTaskRoot = false,
            isLauncherIntent = true,
        ),
    ) { "Duplicate launcher onCreate while real MainActivity is live must be deduplicated" }
    check(!guard.shouldClearSessionOnCreate(hasSavedState = false))
    check(!guard.shouldClearSessionOnDestroy(idDup, isFinishing = true, earlyDuplicateFinish = true))
    guard.onDestroyed(idDup)
    check(guard.activeId() == id1) { "Destroying rejected duplicate must keep original MainActivity active" }

    // 1c. System state restoration (savedInstanceState != null) MUST NOT be rejected or wipe active session cache
    val idRestored = guard.allocateInstanceId()
    check(
        !guard.shouldFinishAsDuplicate(
            instanceId = idRestored,
            hasSavedState = true,
            isTaskRoot = false,
            isLauncherIntent = true,
        ),
    )
    check(!guard.shouldClearSessionOnCreate(hasSavedState = true))
    guard.onAccepted(idRestored)
    check(guard.activeId() == idRestored)

    // 1d. Unrelated task preservation on stopPet: remove task ONLY when isTaskRoot == true
    check(guard.shouldRemoveTaskOnStop(isTaskRoot = true))
    check(!guard.shouldRemoveTaskOnStop(isTaskRoot = false))

    // 1e. Normal exit destroys active instance -> next cold start is accepted cleanly
    check(guard.shouldClearSessionOnDestroy(idRestored, isFinishing = true, earlyDuplicateFinish = false))
    guard.onDestroyed(idRestored)
    check(guard.activeId() == null)
    val idNext = guard.allocateInstanceId()
    check(
        !guard.shouldFinishAsDuplicate(
            instanceId = idNext,
            hasSavedState = false,
            isTaskRoot = false,
            isLauncherIntent = true,
        ),
    )

    // ---- 2. SessionFileStore cache lifecycle tests ----
    val tmpRoot = Files.createTempDirectory("xiaofan-session-store-test").toFile()
    try {
        val sessionDir = File(tmpRoot, "imported_audio_session")
        val legacyCacheDir = File(tmpRoot, "imported_audio")
        legacyCacheDir.mkdirs()
        File(legacyCacheDir, "stale-old.wav").writeBytes(ByteArray(32) { 1 })

        val store = SessionFileStore(maxFileBytes = 1024L, maxTotalBytes = 2048L)
        // Cold start sweeps legacy cacheDir too
        store.clearAll(sessionDir, legacyCacheDir)
        check(!legacyCacheDir.exists())

        val token = "12345678-abcd-ef01-2345-6789abcdef01.wav"
        val tmpFile = File(sessionDir, "$token.tmp")
        sessionDir.mkdirs()
        tmpFile.writeBytes(ByteArray(256) { 7 })

        val registered = store.registerAtomically(sessionDir, token, tmpFile)
        check(registered != null && registered.isFile && registered.length() == 256L)
        check(!tmpFile.exists()) { "Temp file must be renamed atomically" }
        check(store.getFile(token)?.length() == 256L)
        check(store.totalActiveBytes() == 256L)

        // Reject invalid token, 0-byte file, and oversized file without disturbing valid registered audio
        val zeroTmp = File(sessionDir, "zero.tmp").apply { writeBytes(ByteArray(0)) }
        check(store.registerAtomically(sessionDir, "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee.wav", zeroTmp) == null)
        val bigTmp = File(sessionDir, "big.tmp").apply { writeBytes(ByteArray(1500) { 2 }) }
        check(store.registerAtomically(sessionDir, "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee.wav", bigTmp) == null)
        check(store.getFile(token)?.length() == 256L) { "Valid imported audio must remain intact after failed imports" }

        // If external deletion ever happens, getFile cleanly detects missing file & evicts stale entry
        check(registered.delete())
        check(store.getFile(token) == null)
        check(store.activeCount() == 0)

        // Re-register & verify explicit clearAll removes disk files cleanly
        val tmpFile2 = File(sessionDir, "$token.tmp").apply { writeBytes(ByteArray(128) { 9 }) }
        check(store.registerAtomically(sessionDir, token, tmpFile2) != null)
        store.clearAll(sessionDir, legacyCacheDir)
        check(store.activeCount() == 0)
        check(!sessionDir.exists())
    } finally {
        tmpRoot.deleteRecursively()
    }

    println("MainActivityPolicy + SessionFileStore PASS")
}
