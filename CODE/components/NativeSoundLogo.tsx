import React from 'react';
import { type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Defs, Mask, Rect, G, Path } from 'react-native-svg';

interface NativeSoundLogoProps {
  size?: number;
  color?: string;
  style?: StyleProp<ViewStyle>;
}

/**
 * Vector logo rendered from assets/Native Sound Logo.svg.
 * Supports dynamic theme tinting via the `color` prop while preserving the NS cutouts.
 */
export default function NativeSoundLogo({
  size = 32,
  color = '#FFFFFF',
  style,
}: NativeSoundLogoProps) {
  return (
    <Svg
      width={size}
      height={size}
      viewBox="0 0 256 256"
      fill="none"
      style={style}
      accessibilityLabel="Native Sound Logo"
    >
      <Defs>
        <Mask id="ns-groovy-round-cutouts">
          <Rect width="256" height="256" fill="#FFFFFF" />
          <G
            stroke="#000000"
            strokeWidth={6}
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
          >
            <Path d="M 58 181.5 L 58 175 Q 58 171 62 171 L 64 171 Q 66.5 171 68 173.5 L 72.5 181.5" />
            <Path d="M 88 181.5 L 88 171" />
            <Path d="M 58 203 L 58 192.5" />
            <Path d="M 78.5 192.5 L 83 200.5 Q 84.5 203 87 203 L 88 203 L 88 192.5" />
            <Path d="M 194 152 Q 194 149 189 149 L 171 149 Q 165 149 165 154.5 L 165 155.5 Q 165 160 171 160 L 182 160" />
            <Path d="M 178 170 L 189 170 Q 195 170 195 174.5 L 195 175.5 Q 195 181 189 181 L 171 181 Q 166 181 166 178" />
          </G>
        </Mask>
      </Defs>

      <G fill={color} mask="url(#ns-groovy-round-cutouts)">
        <Path d="M 101 180 C 96 144, 112 112, 103 74 C 101 66, 107 60, 115 56 C 145 41, 173 64, 210 39 C 218 34, 225 39, 223 48 C 215 87, 225 123, 212 158 L 195 158 C 206 126, 198 94, 204 66 C 171 87, 145 66, 121 83 C 128 116, 113 146, 118 180 Z" />
        <Path d="M 76 151 C 101 148, 120 162, 118 184 C 116 207, 94 223, 68 223 C 42 223, 28 206, 31 186 C 34 166, 51 154, 76 151 Z" />
        <Path d="M 183 129 C 208 126, 227 140, 225 162 C 223 185, 201 201, 175 201 C 149 201, 135 184, 138 164 C 141 144, 158 132, 183 129 Z" />
      </G>
    </Svg>
  );
}
