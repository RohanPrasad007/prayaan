import React from 'react';
import { View } from 'react-native';
import Svg, {
  Path,
  Circle,
  Defs,
  LinearGradient,
  Stop,
  Rect,
} from 'react-native-svg';

export function PrayaanLogoMark({ size = 32 }: { size?: number }) {
  return (
    <View
      style={{ width: size, height: size }}
      className="rounded-xl bg-primary items-center justify-center overflow-hidden"
    >
      <Svg
        width={size * 0.65}
        height={size * 0.65}
        viewBox="0 0 24 24"
        fill="none"
      >
        <Path
          d="M17 8C8 10 5.9 16.17 3.82 21.34L5.71 22l1-2.3A4.49 4.49 0 0 0 8 20C19 20 22 3 22 3c-1 2-8 2.25-13 3.25S2 11.5 2 13.5s1.75 3.75 1.75 3.75"
          stroke="#FFFFFF"
          strokeWidth={2}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </Svg>
    </View>
  );
}

export function AgriLandscapeBanner({ height = 76 }: { height?: number }) {
  return (
    <View style={{ height }} className="w-full overflow-hidden rounded-b-xl">
      <Svg
        width="100%"
        height="100%"
        viewBox="0 0 360 80"
        preserveAspectRatio="none"
      >
        <Defs>
          <LinearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0%" stopColor="#F0F6F2" stopOpacity="0" />
            <Stop offset="100%" stopColor="#DCFCE7" stopOpacity="0.85" />
          </LinearGradient>
        </Defs>
        <Rect x="0" y="0" width="360" height="80" fill="url(#sky)" />
        <Circle cx="308" cy="24" r="12" fill="#FDE68A" opacity={0.7} />
        <Path
          d="M0 54 Q85 28 180 48 T360 38 L360 80 L0 80 Z"
          fill="#BBF7D0"
          opacity={0.75}
        />
        <Path
          d="M0 64 Q110 42 220 58 T360 52 L360 80 L0 80 Z"
          fill="#86EFAC"
          opacity={0.65}
        />
        <Path
          d="M0 72 Q140 58 260 68 T360 64 L360 80 L0 80 Z"
          fill="#16A34A"
          opacity={0.22}
        />
      </Svg>
    </View>
  );
}
