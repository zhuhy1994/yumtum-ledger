# What the release build must keep. It throws away code it thinks nobody uses, and shortens names. A debug build does neither, so only a release
# build shows what's missing here. These are only called by name (node native/check-release.mjs checks them):
#   our own plugins, by the page
-keep class io.github.zhuhy1994.yumtum.*Plugin { public *; }
#   Google's part of Android's sign-in, by Android (Google's own instructions for Credential Manager)
-if class androidx.credentials.CredentialManager
-keep class androidx.credentials.playservices.** { *; }
-keep class com.google.android.libraries.identity.googleid.** { *; }
