export default {
  expo: {
    name: "FaceRecognitionAppExpo",
    slug: "facerec",
    version: "1.0.0",
    orientation: "portrait",
    icon: "./assets/icon.png",
    userInterfaceStyle: "light",
    newArchEnabled: true,
    splash: {
      image: "./assets/splash-icon.png",
      resizeMode: "contain",
      backgroundColor: "#ffffff",
    },
    ios: {
      supportsTablet: true,
      infoPlist: {
        NSCameraUsageDescription:
          "Camera access is needed to verify your identity.",
      },
    },
    android: {
      minSdkVersion: 26,
      adaptiveIcon: {
        foregroundImage: "./assets/adaptive-icon.png",
        backgroundColor: "#ffffff",
      },
      edgeToEdgeEnabled: true,
      package: "com.rcomissario.FaceRecognitionAppExpo",
      permissions: ["android.permission.CAMERA"],
    },
    web: {
      favicon: "./assets/favicon.png",
    },
    plugins: [
      [
        "react-native-vision-camera",
        {
          cameraPermissionText:
            "Camera access is needed to verify your identity.",
          enableMicrophonePermission: false,
        },
      ],
      [
        "expo-build-properties",
        {
          android: {
            minSdkVersion: 26,
          },
        },
      ],
    ],
    extra: {
      eas: {
        projectId: "ff51d071-2264-4774-a7d8-fa620abf8f3a",
      },
    },
    owner: "salvador-tt",
  },
};
