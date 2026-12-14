import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import type { Database } from "./database.types";
import { caminhoInternoSeguro, tipoDeRota, urlDeLogin } from "@/lib/redirecionamento";

export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({ request });

  const supabase = createServerClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          for (const { name, value } of cookiesToSet) {
            request.cookies.set(name, value);
          }
          supabaseResponse = NextResponse.next({ request });
          for (const { name, value, options } of cookiesToSet) {
            supabaseResponse.cookies.set(name, value, options);
          }
        },
      },
    },
  );

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const tipo = tipoDeRota(request.nextUrl.pathname);

  // Link do e-mail (ex.: /auth/confirmar): quem clica pode estar logado ou não, e a página precisa abrir nos dois casos.
  // O mesmo vale para os documentos legais (/termos e /privacidade): abrem logado ou não.
  if (tipo === "link-de-autenticacao" || tipo === "aberta") {
    return supabaseResponse;
  }

  const isPublicPath = tipo === "publica";

  if (!user && !isPublicPath) {
    // Guarda para onde a pessoa queria ir (ex.: o check-in do QR) para voltar depois do login.
    // `_rsc` é parâmetro interno das navegações do Next: se ficasse no destino, a pessoa voltaria para a
    // resposta crua em vez da página.
    const params = new URLSearchParams(request.nextUrl.search);
    params.delete("_rsc");
    const search = params.size > 0 ? `?${params.toString()}` : "";
    return NextResponse.redirect(new URL(urlDeLogin(request.nextUrl.pathname, search), request.url));
  }

  if (user && isPublicPath) {
    // Já logado em /login?next=...: segue para o destino pedido (só caminhos internos).
    const destino = caminhoInternoSeguro(request.nextUrl.searchParams.get("next"));
    return NextResponse.redirect(new URL(destino, request.url));
  }

  return supabaseResponse;
}
