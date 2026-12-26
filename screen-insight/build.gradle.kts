plugins { id("com.android.application") }
android {
    namespace = "com.jackson.screeninsight"
    compileSdk = 35
    defaultConfig {
        applicationId = "com.jackson.screeninsight"
        minSdk = 28
        targetSdk = 35
        versionCode = 31
        versionName = "3.1"
        manifestPlaceholders["appLabel"] = "Screen Insight"
    }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    buildTypes {
        create("plus") {
            initWith(getByName("debug"))
            applicationIdSuffix = ".plus"
            isDebuggable = false
            manifestPlaceholders["appLabel"] = "Screen Insight+"
        }
        release {
            isMinifyEnabled = true
            isShrinkResources = true
            proguardFiles(getDefaultProguardFile("proguard-android-optimize.txt"), "proguard-rules.pro")
        }
    }
}
