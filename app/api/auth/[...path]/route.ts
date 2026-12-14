import { neonAuth } from "@/lib/auth";

// Proxies the browser's auth calls (sign in, sign up, sign out, session) to Neon Auth.
type Handlers = ReturnType<ReturnType<typeof neonAuth>["handler"]>;
const h = () => neonAuth().handler();

export const GET = (...a: Parameters<Handlers["GET"]>) => h().GET(...a);
export const POST = (...a: Parameters<Handlers["POST"]>) => h().POST(...a);
