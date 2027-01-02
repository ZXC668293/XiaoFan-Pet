plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

val webBuildDir = rootProject.projectDir.resolve("../../.build/web")

android {
    namespace = "dev.xiaofan.pet"
    compileSdk = 35

    defaultConfig {
        applicationId = "dev.xiaofan.pet.theatre"
        minSdk = 26
        targetSdk = 35
        versionCode = 11
        versionName = "0.3.1-android.11"
    }

    sourceSets {
        getByName("main").assets.srcDir(webBuildDir)
    }

    androidResources {
        noCompress += listOf("webm", "webp", "png", "wav", "mp3", "ogg")
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    kotlinOptions {
        jvmTarget = "17"
    }

    buildTypes {
        release {
            isMinifyEnabled = false
        }
    }
}

dependencies {
    implementation("org.jetbrains.kotlin:kotlin-stdlib:2.0.21")
}

tasks.register("checkWebAssets") {
    doLast {
        val web = webBuildDir
        if (!web.resolve("player.js").isFile || !web.resolve("clips").isDirectory) {
            throw GradleException(
                "缺少网页构建产物：请先在仓库根目录执行 npm ci --ignore-scripts 和 npm run build:web。",
            )
        }
    }
}

tasks.named("preBuild") {
    dependsOn("checkWebAssets")
}
