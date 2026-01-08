"use client";

import SimpleBar from "simplebar-react";
import "simplebar-react/dist/simplebar.min.css";

type ScrollbarProps = {
  children: React.ReactNode;
  className?: string;
  style?: React.CSSProperties;
};

export default function Scrollbar({
  children,
  className,
  style,
}: ScrollbarProps) {
  return (
    <SimpleBar className={className} style={style} autoHide={true}>
      {children}
    </SimpleBar>
  );
}
