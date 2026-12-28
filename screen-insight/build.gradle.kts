plugins { id("com.android.application") }
android {
    namespace = "com.jackson.screeninsight"
    compileSdk = 35
    defaultConfig {
        applicationId = "com.jackson.screeninsight"
        minSdk = 28
        targetSdk = 35
        versionCode = 32
        versionName = "3.2"
        manifestPlaceholders["appLabel"] = "Screen Insight"
    }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    buildTypes {
        create("plus") {
            initWith(getByName("debug"))
            applicationIdSuffix = ".night"
            isDebuggable = false
            manifestPlaceholders["appLabel"] = "Screen Insight+ 3.2"
        }
        release {
            isMinifyEnabled = true
            isShrinkResources = true
            proguardFiles(getDefaultProguardFile("proguard-android-optimize.txt"), "proguard-rules.pro")
        }
    }
}
