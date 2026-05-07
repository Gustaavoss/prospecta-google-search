export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const { nicho, cidade, estado } = req.body;

  if (!nicho || !cidade || !estado) {
    return res.status(400).json({ error: 'Missing required fields: nicho, cidade, estado' });
  }

  const ANTHROPIC_API_KEY = process.env.ANTHROPIC_API_KEY;

  if (!ANTHROPIC_API_KEY) {
    return res.status(500).json({ error: 'ANTHROPIC_API_KEY not configured' });
  }

  const searchPrompt = `Pesquise no Google e encontre pelo menos 30 empresas/negócios do tipo "${nicho}" na cidade de ${cidade}, ${estado}, Brasil.

Para CADA negócio encontrado, forneça as informações em formato JSON:
{
  "leads": [
    {
      "nome": "Nome do negócio",
      "telefone": "número com DDD",
      "email": "email se disponível ou null",
      "website": "URL do site ou null",
      "endereco": "endereço completo",
      "nota_google": nota numérica (ex: 4.5) ou null,
      "total_avaliacoes": número ou null,
      "google_maps_url": "link do google maps ou null",
      "tem_website": true ou false,
      "tem_anuncios": true ou false
    }
  ]
}

Use os operadores de busca do Google para encontrar resultados mais precisos:
- "${nicho} ${cidade} ${estado}"  
- "${nicho} perto de mim ${cidade}"
- site:google.com/maps "${nicho}" "${cidade}"

Busque em múltiplas fontes: Google Maps, Google Search, listas locais.
Retorne APENAS o JSON, sem texto adicional, sem markdown.`;

  try {
    const response = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": ANTHROPIC_API_KEY,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model: "claude-sonnet-4-20250514",
        max_tokens: 8000,
        tools: [{ type: "web_search_20250305", name: "web_search" }],
        messages: [{ role: "user", content: searchPrompt }],
      }),
    });

    if (!response.ok) {
      const err = await response.text();
      return res.status(response.status).json({ error: `Anthropic API error: ${err}` });
    }

    const data = await response.json();

    // Extract text blocks
    let fullText = "";
    if (data.content) {
      for (const block of data.content) {
        if (block.type === "text") fullText += block.text;
      }
    }

    // Parse JSON from response
    let leads = [];
    try {
      const jsonMatch = fullText.match(/\{[\s\S]*"leads"[\s\S]*\}/);
      if (jsonMatch) {
        const parsed = JSON.parse(jsonMatch[0]);
        leads = parsed.leads || [];
      }
    } catch (e) {
      try {
        const arrMatch = fullText.match(/\[[\s\S]*\]/);
        if (arrMatch) leads = JSON.parse(arrMatch[0]);
      } catch (e2) {
        // Return raw text for debugging
        return res.status(200).json({ leads: [], raw: fullText.slice(0, 2000) });
      }
    }

    return res.status(200).json({ leads });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
}
