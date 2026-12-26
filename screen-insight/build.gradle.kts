plugins { id("com.android.application") }
android {
    namespace = "com.jackson.screeninsight"
    compileSdk = 35
    defaultConfig {
        applicationId = "com.jackson.screeninsight"
        minSdk = 28
        targetSdk = 35
        versionCode = 30
        versionName = "3.0"
    }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    buildTypes {
        release {
            isMinifyEnabled = true
            isShrinkResources = true
            proguardFiles(getDefaultProguardFile("proguard-android-optimize.txt"), "proguard-rules.pro")
        }
    }
}
