# Preserve annotations, generics, and Kotlin/WebView inner-class metadata
-keepattributes *Annotation*,Signature,InnerClasses,EnclosingMethod

# Preserve all JS bridge methods exposed to the Android WebView
-keepclassmembers class * {
    @android.webkit.JavascriptInterface <methods>;
}

# Preserve UniPort Activities, Services, BroadcastReceivers, JS Bridges & JNI bindings
-keep class com.schmgtportal.uniport.** { *; }
-keep class app.tauri.** { *; }
-keepclassmembers class * {
    native <methods>;
}

-dontwarn org.slf4j.**
-dontwarn javax.annotation.**