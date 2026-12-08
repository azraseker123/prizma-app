import { createClient } from "npm:@supabase/supabase-js@2";

const buckets = ["wardrobe", "beauty-products", "tryon-avatars", "tryon-results"];

Deno.serve(async (request) => {
  if (request.method !== "POST") return Response.json({ error: "method" }, { status: 405 });
  const token = request.headers.get("Authorization")?.match(/^Bearer (\S+)$/i)?.[1];
  if (!token) return Response.json({ error: "unauthorized" }, { status: 401 });

  try {
    const url = Deno.env.get("SUPABASE_URL")!;
    const options = { auth: { persistSession: false, autoRefreshToken: false } };
    const auth = createClient(url, Deno.env.get("SUPABASE_ANON_KEY")!, options);
    const { data: { user }, error } = await auth.auth.getUser(token);
    if (error || !user) return Response.json({ error: "unauthorized" }, { status: 401 });
    if ((await request.json().catch(() => null))?.confirmation !== "delete-account") {
      return Response.json({ error: "confirmation-required" }, { status: 400 });
    }

    const admin = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, options);
    for (const bucket of buckets) {
      const storage = admin.storage.from(bucket);
      async function clearFolder(folder: string) {
        while (true) {
          const { data, error } = await storage.list(folder, { limit: 100 });
          if (error) throw error;
          if (!data.length) return;
          const paths: string[] = [];
          for (const entry of data) {
            const path = folder + "/" + entry.name;
            if (entry.id) paths.push(path);
            else await clearFolder(path);
          }
          if (paths.length) {
            const { error } = await storage.remove(paths);
            if (error) throw error;
          }
        }
      }
      await clearFolder(user.id);
    }
    const { error: deletionError } = await admin.auth.admin.deleteUser(user.id);
    if (deletionError) throw deletionError;
    return Response.json({ deleted: true });
  } catch (error) {
    console.error("Account deletion failed", error);
    return Response.json({ error: "deletion-failed" }, { status: 500 });
  }
});
