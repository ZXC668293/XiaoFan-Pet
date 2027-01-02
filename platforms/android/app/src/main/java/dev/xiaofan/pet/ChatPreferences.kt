package dev.xiaofan.pet

import android.content.Context
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import android.util.Base64
import java.security.KeyStore
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec

/** Only the provider URL, model and opt-in encrypted credential are persisted. */
internal class ChatPreferences(context: Context) {
    private val data = context.getSharedPreferences("pet_chat_v1", Context.MODE_PRIVATE)
    private val alias = "xiaofan.chat.key.v1"
    val url get() = data.getString("endpoint", "").orEmpty()
    val model get() = data.getString("model", "").orEmpty()
    val remembered get() = data.contains("sealed")

    private fun key(create: Boolean): SecretKey {
        val store = KeyStore.getInstance("AndroidKeyStore").apply { load(null) }
        (store.getKey(alias, null) as? SecretKey)?.let { return it }
        check(create)
        val generator = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore")
        generator.init(KeyGenParameterSpec.Builder(alias, KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT)
            .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
            .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
            .setKeySize(256).build())
        return generator.generateKey()
    }

    fun save(destination: String, modelName: String, secret: String, remember: Boolean) {
        require(destination == ChatApi.endpoint(destination) && ChatApi.validModel(modelName) && ChatApi.validKey(secret))
        val edit = data.edit().clear().putString("endpoint", destination).putString("model", modelName)
        if (remember && secret.isNotEmpty()) {
            val cipher = Cipher.getInstance("AES/GCM/NoPadding")
            cipher.init(Cipher.ENCRYPT_MODE, key(true))
            cipher.updateAAD(destination.toByteArray())
            val sealed = cipher.doFinal(secret.toByteArray())
            edit.putString("iv", Base64.encodeToString(cipher.iv, Base64.NO_WRAP))
            edit.putString("sealed", Base64.encodeToString(sealed, Base64.NO_WRAP))
        }
        check(edit.commit())
    }

    fun readKey(destination: String): String {
        check(destination == url && destination == ChatApi.endpoint(destination))
        if (!remembered) return ""
        fun decode(field: String) = Base64.decode(data.getString(field, "").orEmpty(), Base64.NO_WRAP)
        val cipher = Cipher.getInstance("AES/GCM/NoPadding")
        cipher.init(Cipher.DECRYPT_MODE, key(false), GCMParameterSpec(128, decode("iv")))
        cipher.updateAAD(destination.toByteArray())
        return String(cipher.doFinal(decode("sealed")), Charsets.UTF_8)
    }

    fun clear() {
        data.edit().clear().apply()
        runCatching { KeyStore.getInstance("AndroidKeyStore").apply { load(null) }.deleteEntry(alias) }
    }
}
