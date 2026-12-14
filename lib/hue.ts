export const hue = (s: string) => {
  let h = 0;
  for (const c of s) h = (h * 31 + c.charCodeAt(0)) % 360;
  return h;
};

export const hueStyle = (s: string) => ({ background: `hsl(${hue(s)} 55% 42%)` });
