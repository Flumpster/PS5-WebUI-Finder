plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

// The signing key is never stored in the repository. GitHub Actions supplies it from encrypted secrets.
// Without those secrets (for example a fork), the build falls back to the normal Android debug key.
val releaseKeystore: String? = System.getenv("KEYSTORE_FILE")

android {
    namespace = "app.flump.ps5webuifinder"
    compileSdk = 34

    defaultConfig {
        applicationId = "app.flump.ps5webuifinder"
        minSdk = 24
        targetSdk = 34
        // A release tag such as v0.2.0 sets both numbers. Test builds are named like 0.2.0-test.5 (latest release plus a test number).
        // The code is release * 1000 + test number, so 0.2.0-test.5 sits above 0.2.0 and below 0.2.1 and installs over the release.
        val tagVersion = System.getenv("APP_VERSION")
        val parts = tagVersion?.substringBefore("-")?.split(".")?.mapNotNull { it.toIntOrNull() }
        val testNumber = tagVersion?.substringAfter("-test.", "")?.toIntOrNull() ?: 0
        versionCode = if (parts != null && parts.size == 3) (parts[0] * 10000 + parts[1] * 100 + parts[2]) * 1000 + minOf(testNumber, 999)
                      else System.getenv("GITHUB_RUN_NUMBER")?.toIntOrNull() ?: 1
        versionName = tagVersion ?: "0.1.0"
    }
    signingConfigs {
        if (releaseKeystore != null) {
            create("release") {
                storeFile = file(releaseKeystore)
                storePassword = System.getenv("KEYSTORE_PASSWORD")
                keyAlias = System.getenv("KEY_ALIAS")
                keyPassword = System.getenv("KEY_PASSWORD")
            }
        }
    }
    buildTypes {
        release {
            isMinifyEnabled = false
            signingConfig = if (releaseKeystore != null) signingConfigs.getByName("release") else signingConfigs.getByName("debug")
        }
    }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    kotlinOptions { jvmTarget = "17" }
    // The interface is shared with the desktop apps, so it lives in the top-level web/ folder.
    sourceSets { getByName("main") { assets.srcDirs("../../web") } }
}

dependencies {
    implementation("androidx.webkit:webkit:1.12.1")
}
