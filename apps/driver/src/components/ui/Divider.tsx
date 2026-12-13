import React from 'react';
import { View, type ViewProps } from 'react-native';

export interface DividerProps extends ViewProps {
  thick?: boolean;
}

export function Divider({ thick = false, className = '', style, ...props }: DividerProps) {
  return (
    <View
      className={`w-full ${thick ? 'h-0.5 bg-primary/20' : 'h-[1px] bg-outline-variant/60'} my-2 ${className}`}
      style={style}
      {...props}
    />
  );
}

