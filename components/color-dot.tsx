interface ColorDotProps {
  color: string;
  size?: "sm" | "md";
}

export function ColorDot({ color, size = "md" }: ColorDotProps) {
  const dimensions = size === "sm" ? "h-2.5 w-2.5" : "h-3.5 w-3.5";

  return <span className={`inline-block rounded-full ${dimensions}`} style={{ backgroundColor: color }} />;
}
