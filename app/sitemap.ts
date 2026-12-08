import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/env";
import { supabasePublico } from "@/lib/supabase/publico";

export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base: MetadataRoute.Sitemap = [{ url: `${SITE_URL}/`, changeFrequency: "weekly", priority: 1 }];
  try {
    const { data } = await supabasePublico().from("motos").select("id, atualizado_em").eq("ativo", true);
    return base.concat(
      (data || []).map((m) => ({ url: `${SITE_URL}/motos/${m.id}`, lastModified: m.atualizado_em, changeFrequency: "weekly" as const, priority: 0.8 }))
    );
  } catch {
    return base;
  }
}
