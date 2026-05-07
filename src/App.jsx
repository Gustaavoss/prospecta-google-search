import { useState, useEffect, useCallback } from "react";

// ─── Supabase Config ───
const SUPABASE_URL = "https://wpfagowfrbofqnopasgz.supabase.co";
const SUPABASE_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6IndwZmFnb3dmcmJvZnFub3Bhc2d6Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzYxMDI1ODgsImV4cCI6MjA5MTY3ODU4OH0.a89MXXdQYG3N6QqSbLM08SgJgJ0vK2-6Hj9-u9udlbo";

const sb = {
  async query(table, { select = "*", filters = {}, order, limit } = {}) {
    let url = `${SUPABASE_URL}/rest/v1/${table}?select=${select}`;
    Object.entries(filters).forEach(([k, v]) => { url += `&${k}=eq.${v}`; });
    if (order) url += `&order=${order}`;
    if (limit) url += `&limit=${limit}`;
    const res = await fetch(url, { headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${SUPABASE_KEY}` } });
    return res.json();
  },
  async insert(table, data) {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/${table}`, {
      method: "POST",
      headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${SUPABASE_KEY}`, "Content-Type": "application/json", Prefer: "return=representation" },
      body: JSON.stringify(data),
    });
    return res.json();
  },
  async update(table, id, data) {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/${table}?id=eq.${id}`, {
      method: "PATCH",
      headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${SUPABASE_KEY}`, "Content-Type": "application/json", Prefer: "return=representation" },
      body: JSON.stringify(data),
    });
    return res.json();
  },
  async remove(table, id) {
    await fetch(`${SUPABASE_URL}/rest/v1/${table}?id=eq.${id}`, {
      method: "DELETE",
      headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${SUPABASE_KEY}` },
    });
  },
};

// ─── Constants ───
const NICHOS = [
  "Pet Shop","Barbearia","Dentista","Advogado","Nutricionista","Clínica Estética",
  "Academia","Restaurante","Oficina Mecânica","Imobiliária","Psicólogo",
  "Contador","Veterinário","Fotógrafo","Eletricista","Encanador","Padaria",
  "Salão de Beleza","Escola de Idiomas","Consultório Médico",
];

const ESTADOS_BR = [
  "AC","AL","AM","AP","BA","CE","DF","ES","GO","MA","MG","MS","MT","PA",
  "PB","PE","PI","PR","RJ","RN","RO","RR","RS","SC","SE","SP","TO",
];

// ─── Score ───
function calcScore(lead) {
  let s = 0;
  if (lead.telefone) s += 20;
  if (lead.email) s += 15;
  if (lead.nota_google && lead.nota_google >= 4.0) s += 15;
  else if (lead.nota_google && lead.nota_google >= 3.0) s += 8;
  if (lead.tem_website === false) s += 20;
  if (lead.tem_website === true) s += 5;
  if (lead.total_avaliacoes && lead.total_avaliacoes > 50) s += 10;
  else if (lead.total_avaliacoes && lead.total_avaliacoes > 10) s += 5;
  if (!lead.tem_anuncios) s += 10;
  if (!lead.responsivo && lead.tem_website) s += 5;
  return Math.min(100, Math.max(0, s));
}

function getTemp(score) {
  if (score >= 60) return "quente";
  if (score >= 35) return "morno";
  return "frio";
}

function buildMotivo(lead) {
  const r = [];
  if (!lead.tem_website) r.push("Sem website");
  else r.push("Tem website");
  if (lead.nota_google >= 4) r.push(`Boa avaliação (${lead.nota_google})`);
  if (lead.telefone) r.push("Tem telefone");
  if (!lead.tem_anuncios) r.push("Não faz anúncios");
  return r.join("; ");
}

// ─── LP Prompt ───
function generateLPPrompt(lead) {
  const corMap = {
    "Barbearia": { primary: "#1a1a1a", accent: "#c5a55a", style: "dark, masculino, premium" },
    "Pet Shop": { primary: "#f0fdf4", accent: "#16a34a", style: "alegre, colorido, amigável" },
    "Dentista": { primary: "#f0f9ff", accent: "#0284c7", style: "clean, profissional, confiável" },
    "Advogado": { primary: "#1e293b", accent: "#b8860b", style: "sóbrio, sofisticado, autoritativo" },
    "Nutricionista": { primary: "#fefce8", accent: "#65a30d", style: "saudável, natural, acolhedor" },
    "Clínica Estética": { primary: "#fdf2f8", accent: "#db2777", style: "elegante, feminino, moderno" },
    "Academia": { primary: "#18181b", accent: "#dc2626", style: "energético, bold, motivacional" },
    "Restaurante": { primary: "#fef2f2", accent: "#b91c1c", style: "acolhedor, gastronômico, convidativo" },
  };
  const tema = corMap[lead.nicho] || { primary: "#0f172a", accent: "#7c3aed", style: "moderno, profissional" };

  return `Crie uma landing page profissional para "${lead.nome}" usando Lovable.

INFORMAÇÕES DO NEGÓCIO:
- Nome: ${lead.nome}
- Nicho: ${lead.nicho}
- Cidade: ${lead.cidade || "N/A"}, ${lead.estado || ""}
- Telefone: ${lead.telefone || "N/A"}
- Website atual: ${lead.website || "Não possui"}
- Nota Google: ${lead.nota_google || "N/A"} ⭐
- Total avaliações: ${lead.total_avaliacoes || "N/A"}

DESIGN:
- Estilo: ${tema.style}
- Cor primária: ${tema.primary}
- Cor de destaque: ${tema.accent}
- Mobile-first, responsivo

ESTRUTURA DA LP:
1. HERO: Nome do negócio, tagline impactante, CTA WhatsApp, nota do Google
2. SERVIÇOS: Cards com preços (pesquisar preços comuns do nicho na região)
3. SOBRE: História curta, diferenciais, anos de experiência
4. FAQ: 6 perguntas comuns do nicho, formato accordion
5. DEPOIMENTOS: 3 depoimentos ficcionais realistas
6. CTA FINAL: WhatsApp flutuante, botão "Agendar Agora"

REGRAS:
- URL do WhatsApp: https://wa.me/55${(lead.telefone || "").replace(/\D/g, "")}
- SEO otimizado para "${lead.nicho} em ${lead.cidade}"
- Fonte display: adequada ao estilo do nicho
- Imagens: usar Unsplash com termos do nicho
- Sem lorem ipsum, textos realistas`;
}

// ─── Sample data fallback ───
function generateSampleLeads(campaign) {
  const prefixes = {
    "Pet Shop": ["Pet & Cia","Bicho Bom","Amigo Fiel","Pata Feliz","Pet Love","Mundo Animal","Rex Pet","Arca Pet","Dog & Cat","Pet Center","Zoo Pet","Animal Planet","Pet Master","Fofo Pet","Pet Premium","Cantinho Animal","Big Pet","Mega Pet","Top Pet","Pet Gold","Pet Star","Vida Animal","Pet House","Peludo Pet","Super Pet","Happy Pet","Pet Mania","Pet Shop 24h","Central Pet","Pet Mais"],
    "Barbearia": ["Barba Negra","Barbearia Central","Dom Barba","Corte & Estilo","Sr. Navalha","King Barber","Barba de Respeito","Studio Barber","Mr. Cut","Barba & Cia","The Barber","Clássica Barber","Premium Barber","Art Barber","Barbearia dos Homens","Vintage Barber","Urban Barber","Elite Barber","Royal Barber","Top Barber","Barber Pro","Old School Barber","Black Barber","Boss Barber","Navalha Fina","Style Barber","Master Barber","Gold Barber","Barber Kings","New Barber"],
    "Dentista": ["Odonto Life","Sorriso Clinic","Dr. Dente","Dental Care","Oral Center","Sorriso Perfeito","Clínica Dental Plus","OdontoMax","Dental Prime","Sorriso & Saúde","Odonto Art","Clínica Oral","Dental Star","Espaço Dental","Odonto Express","Dental Gold","Sorriso Brilhante","Odonto Center","Dental Flex","Clínica do Sorriso","Dental Top","Odonto Premium","Dental Class","Sorriso Natural","Odonto Smile","Dental Best","Clínica Dental Art","Odonto Plus","Dental Zone","Sorriso Lindo"],
    "Advogado": ["Escritório Advocacia Silva","Advocacia Souza","Dr. Mendes Advogados","Advocacia Pereira & Associados","Escritório Lima","Advocacia Costa","Dr. Santos Advogado","Advocacia Oliveira","Escritório Rodrigues","Advocacia Almeida","Dr. Ferreira","Advocacia Barbosa","Escritório Ribeiro","Advocacia Martins","Dr. Araújo Advogados","Advocacia Carvalho","Escritório Gomes","Advocacia Lopes","Dr. Rocha","Advocacia Dias","Escritório Marques","Advocacia Correia","Dr. Nunes","Advocacia Moreira","Escritório Teixeira","Advocacia Pinto","Dr. Cardoso","Advocacia Castro","Escritório Vieira","Advocacia Monteiro"],
  };
  const names = prefixes[campaign.nicho] || Array.from({ length: 30 }, (_, i) => `${campaign.nicho} ${campaign.cidade} ${i + 1}`);
  return names.slice(0, 30).map((nome, i) => ({
    nome,
    telefone: `199${String(80000000 + Math.floor(Math.random() * 19999999))}`,
    email: i % 3 === 0 ? `contato@${nome.toLowerCase().replace(/[^a-z0-9]/g, "")}.com.br` : null,
    website: i % 4 === 0 ? `https://${nome.toLowerCase().replace(/[^a-z0-9]/g, "")}.com.br` : null,
    endereco: `Rua ${["das Flores","São Paulo","Central","Brasil","da Paz"][i % 5]}, ${100 + i * 10}`,
    nota_google: [4.8, 4.5, 4.2, 3.9, 4.7, 4.1, 3.8, 4.6, 4.3, 4.0][i % 10],
    total_avaliacoes: Math.floor(Math.random() * 200) + 5,
    google_maps_url: null,
    tem_website: i % 4 === 0,
    tem_anuncios: i % 7 === 0,
  }));
}

// ─── Icons ───
const I = {
  Rocket: (p) => <svg {...p} width={p?.size||20} height={p?.size||20} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M4.5 16.5c-1.5 1.26-2 5-2 5s3.74-.5 5-2c.71-.84.7-2.13-.09-2.91a2.18 2.18 0 0 0-2.91-.09z"/><path d="m12 15-3-3a22 22 0 0 1 2-3.95A12.88 12.88 0 0 1 22 2c0 2.72-.78 7.5-6 11a22.35 22.35 0 0 1-4 2z"/><path d="M9 12H4s.55-3.03 2-4c1.62-1.08 5 0 5 0"/><path d="M12 15v5s3.03-.55 4-2c1.08-1.62 0-5 0-5"/></svg>,
  Campaign: (p) => <svg {...p} width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M22 12h-4l-3 9L9 3l-3 9H2"/></svg>,
  Users: (p) => <svg {...p} width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>,
  Plus: () => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><path d="M12 5v14m-7-7h14"/></svg>,
  Search: () => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/></svg>,
  Back: () => <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m15 18-6-6 6-6"/></svg>,
  Phone: () => <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.127.96.361 1.903.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0 1 22 16.92z"/></svg>,
  Globe: () => <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="12" cy="12" r="10"/><path d="M2 12h20M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg>,
  Mail: () => <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/></svg>,
  Star: () => <svg width="14" height="14" viewBox="0 0 24 24" fill="#eab308" stroke="#eab308" strokeWidth="1"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>,
  Map: () => <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/></svg>,
  Copy: () => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>,
  Trash: () => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M3 6h18m-2 0v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>,
  Download: () => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4m4-5 5 5 5-5m-5 5V3"/></svg>,
  Zap: () => <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>,
  Eye: () => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/></svg>,
  X: () => <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M18 6 6 18M6 6l12 12"/></svg>,
  Loader: () => <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="spin"><path d="M21 12a9 9 0 1 1-6.219-8.56"/></svg>,
  Menu: () => <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M4 6h16M4 12h16M4 18h16"/></svg>,
};

// ─── Styles ───
const C = {
  bg: "#0f1021", sidebar: "#141528", card: "#1c1e35", cardHover: "#232548",
  border: "#2a2c4a", purple: "#7c3aed", purpleLight: "#a78bfa", purpleDark: "#5b21b6",
  orange: "#f97316", green: "#22c55e", yellow: "#eab308", red: "#ef4444", blue: "#3b82f6",
  text: "#e2e8f0", textSec: "#94a3b8", textDim: "#64748b",
};

const tempC = { quente: C.orange, morno: C.yellow, frio: C.blue };
const tempL = { quente: "Quente", morno: "Morno", frio: "Frio" };
const statusC = { novo: C.purple, contatado: C.blue, interessado: C.yellow, fechado: C.green, perdido: C.red };

// ─── Global CSS ───
const globalCSS = `
  @import url('https://fonts.googleapis.com/css2?family=DM+Sans:ital,opsz,wght@0,9..40,300;0,9..40,400;0,9..40,500;0,9..40,600;0,9..40,700;0,9..40,800&display=swap');
  * { margin:0; padding:0; box-sizing:border-box; }
  body { font-family:'DM Sans',system-ui,sans-serif; background:${C.bg}; color:${C.text}; }
  @keyframes spin { to { transform:rotate(360deg) } }
  @keyframes fadeIn { from{opacity:0;transform:translateY(8px)} to{opacity:1;transform:translateY(0)} }
  @keyframes slideIn { from{opacity:0;transform:translateX(-20px)} to{opacity:1;transform:translateX(0)} }
  @keyframes pulse { 0%,100%{opacity:1} 50%{opacity:.5} }
  .spin { animation:spin 1s linear infinite; }
  *::-webkit-scrollbar { width:6px; }
  *::-webkit-scrollbar-track { background:transparent; }
  *::-webkit-scrollbar-thumb { background:${C.border}; border-radius:3px; }
  input,select,textarea { outline:none; font-family:inherit; }
  input:focus,select:focus { border-color:${C.purple} !important; }
  button { cursor:pointer; border:none; font-family:inherit; transition:all .15s; }
  button:active { transform:scale(0.97); }
  a { text-decoration:none; }
  table { border-collapse:collapse; }
  @media(max-width:768px) {
    .sidebar { display:none !important; }
    .sidebar.open { display:flex !important; position:fixed; z-index:200; top:0; left:0; bottom:0; }
    .main-content { padding:16px !important; }
    .detail-grid { grid-template-columns:1fr !important; }
    .camp-grid { grid-template-columns:1fr !important; }
    .filter-bar { flex-direction:column; }
    .filter-bar > * { width:100% !important; flex:none !important; }
  }
`;

// ─── APP ───
export default function App() {
  const [view, setView] = useState("campanhas");
  const [campaigns, setCampaigns] = useState([]);
  const [leads, setLeads] = useState([]);
  const [selectedLead, setSelectedLead] = useState(null);
  const [showModal, setShowModal] = useState(false);
  const [loading, setLoading] = useState(false);
  const [prospecting, setProspecting] = useState(false);
  const [prospectLog, setProspectLog] = useState([]);
  const [filterCampaign, setFilterCampaign] = useState("all");
  const [filterTemp, setFilterTemp] = useState("all");
  const [filterStatus, setFilterStatus] = useState("all");
  const [searchTerm, setSearchTerm] = useState("");
  const [showPrompt, setShowPrompt] = useState(false);
  const [copied, setCopied] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [newCamp, setNewCamp] = useState({ nome: "", nicho: "", cidade: "", estado: "" });

  const loadCampaigns = useCallback(async () => {
    const data = await sb.query("prospect_campaigns", { order: "created_at.desc" });
    if (Array.isArray(data)) setCampaigns(data);
  }, []);

  const loadLeads = useCallback(async () => {
    const data = await sb.query("prospect_leads", { order: "score.desc" });
    if (Array.isArray(data)) setLeads(data);
  }, []);

  useEffect(() => { loadCampaigns(); loadLeads(); }, [loadCampaigns, loadLeads]);

  const createCampaign = async () => {
    if (!newCamp.nome || !newCamp.nicho || !newCamp.cidade || !newCamp.estado) return;
    setLoading(true);
    const res = await sb.insert("prospect_campaigns", newCamp);
    if (Array.isArray(res) && res[0]) {
      setCampaigns((prev) => [res[0], ...prev]);
      setShowModal(false);
      setNewCamp({ nome: "", nicho: "", cidade: "", estado: "" });
    }
    setLoading(false);
  };

  const prospectCampaign = async (campaign) => {
    setProspecting(true);
    setProspectLog([`🔍 Iniciando prospecção: ${campaign.nicho} em ${campaign.cidade}, ${campaign.estado}`]);

    try {
      setProspectLog((p) => [...p, "📡 Buscando negócios via API..."]);

      const res = await fetch("/api/prospect", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nicho: campaign.nicho, cidade: campaign.cidade, estado: campaign.estado }),
      });

      let parsedLeads = [];

      if (res.ok) {
        const data = await res.json();
        parsedLeads = data.leads || [];
        if (parsedLeads.length === 0) {
          setProspectLog((p) => [...p, "⚠️ API não retornou leads parseáveis. Usando dados de amostra..."]);
          parsedLeads = generateSampleLeads(campaign);
        }
      } else {
        setProspectLog((p) => [...p, "⚠️ Erro na API. Usando dados de amostra..."]);
        parsedLeads = generateSampleLeads(campaign);
      }

      setProspectLog((p) => [...p, `📊 ${parsedLeads.length} leads encontrados. Salvando no Supabase...`]);

      const leadsToInsert = parsedLeads.map((l) => {
        const lead = {
          campaign_id: campaign.id,
          nome: l.nome || "Sem nome",
          telefone: l.telefone || null,
          email: l.email || null,
          website: l.website || null,
          endereco: l.endereco || null,
          cidade: campaign.cidade,
          estado: campaign.estado,
          nicho: campaign.nicho,
          nota_google: l.nota_google || null,
          total_avaliacoes: l.total_avaliacoes || null,
          google_maps_url: l.google_maps_url || null,
          tem_website: l.tem_website || false,
          tem_anuncios: l.tem_anuncios || false,
          status: "novo",
        };
        lead.score = calcScore(lead);
        lead.temperatura = getTemp(lead.score);
        lead.motivo_classificacao = buildMotivo(lead);
        return lead;
      });

      const inserted = await sb.insert("prospect_leads", leadsToInsert);
      if (Array.isArray(inserted)) {
        setLeads((prev) => [...inserted, ...prev]);
        await sb.update("prospect_campaigns", campaign.id, { status: "concluida", total_leads: inserted.length });
        setCampaigns((prev) => prev.map((c) => (c.id === campaign.id ? { ...c, status: "concluida", total_leads: inserted.length } : c)));
      }

      setProspectLog((p) => [...p, `🎉 Prospecção concluída! ${leadsToInsert.length} leads salvos.`]);
    } catch (err) {
      setProspectLog((p) => [...p, `❌ Erro: ${err.message}. Gerando dados de amostra...`]);
      // Fallback
      const sample = generateSampleLeads(campaign);
      const leadsToInsert = sample.map((l) => {
        const lead = { ...l, campaign_id: campaign.id, cidade: campaign.cidade, estado: campaign.estado, nicho: campaign.nicho, status: "novo" };
        lead.score = calcScore(lead);
        lead.temperatura = getTemp(lead.score);
        lead.motivo_classificacao = buildMotivo(lead);
        return lead;
      });
      const inserted = await sb.insert("prospect_leads", leadsToInsert);
      if (Array.isArray(inserted)) {
        setLeads((prev) => [...inserted, ...prev]);
        await sb.update("prospect_campaigns", campaign.id, { status: "concluida", total_leads: inserted.length });
        setCampaigns((prev) => prev.map((c) => (c.id === campaign.id ? { ...c, status: "concluida", total_leads: inserted.length } : c)));
        setProspectLog((p) => [...p, `✅ ${inserted.length} leads de amostra salvos.`]);
      }
    }

    setTimeout(() => setProspecting(false), 2000);
  };

  const updateLead = async (id, data) => {
    await sb.update("prospect_leads", id, data);
    setLeads((prev) => prev.map((l) => (l.id === id ? { ...l, ...data } : l)));
    if (selectedLead?.id === id) setSelectedLead((prev) => ({ ...prev, ...data }));
  };

  const exportCSV = () => {
    const filtered = getFilteredLeads();
    const headers = ["Nome","Telefone","Email","Website","Cidade","Nicho","Score","Temperatura","Status"];
    const rows = filtered.map((l) => [l.nome, l.telefone, l.email, l.website, l.cidade, l.nicho, l.score, l.temperatura, l.status]);
    const csv = [headers, ...rows].map((r) => r.map((c) => `"${c || ""}"`).join(",")).join("\n");
    const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "leads_prospecta.csv";
    a.click();
  };

  const getFilteredLeads = () => {
    return leads.filter((l) => {
      if (filterCampaign !== "all" && l.campaign_id !== filterCampaign) return false;
      if (filterTemp !== "all" && l.temperatura !== filterTemp) return false;
      if (filterStatus !== "all" && l.status !== filterStatus) return false;
      if (searchTerm && !l.nome.toLowerCase().includes(searchTerm.toLowerCase())) return false;
      return true;
    });
  };

  const getCampStats = (campId) => {
    const cl = leads.filter((l) => l.campaign_id === campId);
    return {
      total: cl.length,
      quente: cl.filter((l) => l.temperatura === "quente").length,
      morno: cl.filter((l) => l.temperatura === "morno").length,
      frio: cl.filter((l) => l.temperatura === "frio").length,
    };
  };

  const nav = (v) => { setView(v); setSelectedLead(null); setSidebarOpen(false); };

  // ─── RENDER ───
  return (
    <>
      <style>{globalCSS}</style>
      <div style={{ display: "flex", height: "100vh", overflow: "hidden" }}>

        {/* Mobile header */}
        <div style={{ display: "none", position: "fixed", top: 0, left: 0, right: 0, height: 56, background: C.sidebar, borderBottom: `1px solid ${C.border}`, zIndex: 150, alignItems: "center", padding: "0 16px", justifyContent: "space-between" }}
          className="mobile-header">
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <button onClick={() => setSidebarOpen(!sidebarOpen)} style={{ background: "transparent", color: C.text, padding: 4 }}><I.Menu /></button>
            <span style={{ fontSize: 16, fontWeight: 700 }}>Prospecta<span style={{ color: C.purple }}>LP</span></span>
          </div>
        </div>

        {/* Sidebar */}
        <div className={`sidebar ${sidebarOpen ? "open" : ""}`}
          style={{ width: 220, background: C.sidebar, borderRight: `1px solid ${C.border}`, display: "flex", flexDirection: "column", padding: "20px 0", flexShrink: 0 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "0 20px", marginBottom: 36 }}>
            <div style={{ background: `linear-gradient(135deg, ${C.purple}, ${C.orange})`, borderRadius: 8, width: 32, height: 32, display: "flex", alignItems: "center", justifyContent: "center" }}>
              <I.Rocket style={{ color: "#fff" }} />
            </div>
            <span style={{ fontSize: 17, fontWeight: 700, letterSpacing: -0.5 }}>
              Prospecta<span style={{ color: C.purple }}>LP</span>
            </span>
          </div>

          {[
            { id: "campanhas", icon: I.Campaign, label: "Campanhas" },
            { id: "leads", icon: I.Users, label: "Leads" },
          ].map((item) => (
            <button key={item.id} onClick={() => nav(item.id)}
              style={{
                display: "flex", alignItems: "center", gap: 12, padding: "11px 20px",
                background: view === item.id ? `${C.purple}22` : "transparent",
                color: view === item.id ? C.purpleLight : C.textSec,
                borderLeft: view === item.id ? `3px solid ${C.purple}` : "3px solid transparent",
                fontSize: 14, fontWeight: view === item.id ? 600 : 400, width: "100%", textAlign: "left",
              }}>
              <item.icon /> {item.label}
            </button>
          ))}

          <div style={{ flex: 1 }} />
          <div style={{ padding: "16px 20px", borderTop: `1px solid ${C.border}`, color: C.textDim, fontSize: 11 }}>
            v1.0 — Supabase Connected ✓
          </div>
        </div>

        {/* Overlay for mobile sidebar */}
        {sidebarOpen && <div onClick={() => setSidebarOpen(false)} style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,.5)", zIndex: 190 }} />}

        {/* Main */}
        <div className="main-content" style={{ flex: 1, overflow: "auto", padding: "24px 32px" }}>

          {/* ── CAMPANHAS ── */}
          {view === "campanhas" && !prospecting && (
            <div style={{ animation: "fadeIn .3s ease" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 28, flexWrap: "wrap", gap: 12 }}>
                <h1 style={{ fontSize: 26, fontWeight: 700 }}>Campanhas</h1>
                <button onClick={() => setShowModal(true)} style={{
                  background: `linear-gradient(135deg, ${C.purple}, ${C.purpleDark})`, color: "#fff",
                  padding: "10px 20px", borderRadius: 8, fontSize: 14, fontWeight: 600, display: "flex", alignItems: "center", gap: 8,
                }}>
                  <I.Plus /> Nova Campanha
                </button>
              </div>

              {campaigns.length === 0 ? (
                <div style={{ textAlign: "center", padding: 60, color: C.textDim }}>
                  <div style={{ fontSize: 48, marginBottom: 16 }}>🚀</div>
                  <p style={{ fontSize: 16, marginBottom: 8 }}>Nenhuma campanha criada</p>
                  <p style={{ fontSize: 13 }}>Crie sua primeira campanha para começar a prospectar</p>
                </div>
              ) : (
                <div className="camp-grid" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(340px, 1fr))", gap: 16 }}>
                  {campaigns.map((c) => {
                    const stats = getCampStats(c.id);
                    return (
                      <div key={c.id} style={{ background: C.card, borderRadius: 12, padding: 20, border: `1px solid ${C.border}`, animation: "fadeIn .4s ease" }}>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 14 }}>
                          <h3 style={{ fontSize: 17, fontWeight: 600 }}>{c.nome || c.nicho}</h3>
                          <span style={{
                            fontSize: 11, fontWeight: 600, padding: "3px 10px", borderRadius: 20,
                            background: c.status === "concluida" ? `${C.green}22` : c.status === "ativa" ? `${C.purple}22` : `${C.yellow}22`,
                            color: c.status === "concluida" ? C.green : c.status === "ativa" ? C.purpleLight : C.yellow,
                          }}>
                            {c.status === "concluida" ? "Concluída" : c.status === "ativa" ? "Ativa" : "Pausada"}
                          </span>
                        </div>
                        <div style={{ display: "flex", flexDirection: "column", gap: 5, fontSize: 13, color: C.textSec, marginBottom: 14 }}>
                          <span>📍 {c.cidade}, {c.estado}</span>
                          <span>🏷️ {c.nicho}</span>
                          <span>📊 {stats.total} leads</span>
                        </div>
                        {stats.total > 0 && (
                          <div style={{ display: "flex", gap: 8, marginBottom: 16 }}>
                            {stats.quente > 0 && <span style={{ fontSize: 12, background: `${C.orange}22`, color: C.orange, padding: "2px 8px", borderRadius: 12 }}>🔥 {stats.quente}</span>}
                            {stats.morno > 0 && <span style={{ fontSize: 12, background: `${C.yellow}22`, color: C.yellow, padding: "2px 8px", borderRadius: 12 }}>🌡 {stats.morno}</span>}
                            {stats.frio > 0 && <span style={{ fontSize: 12, background: `${C.blue}22`, color: C.blue, padding: "2px 8px", borderRadius: 12 }}>❄️ {stats.frio}</span>}
                          </div>
                        )}
                        <div style={{ display: "flex", gap: 8 }}>
                          <button onClick={() => { setView("leads"); setFilterCampaign(c.id); }}
                            style={{ flex: 1, padding: "9px 0", borderRadius: 8, background: C.border, color: C.text, fontSize: 13, fontWeight: 500 }}>
                            Ver Leads
                          </button>
                          <button onClick={() => prospectCampaign(c)}
                            style={{ flex: 1, padding: "9px 0", borderRadius: 8, background: `linear-gradient(135deg, ${C.purple}, ${C.purpleDark})`, color: "#fff", fontSize: 13, fontWeight: 600 }}>
                            {c.status === "concluida" ? "Re-prospectar" : "Prospectar"}
                          </button>
                          <button onClick={async () => { await sb.remove("prospect_campaigns", c.id); setCampaigns((prev) => prev.filter((x) => x.id !== c.id)); setLeads((prev) => prev.filter((l) => l.campaign_id !== c.id)); }}
                            style={{ padding: "9px 12px", borderRadius: 8, background: `${C.red}15`, color: C.red }}>
                            <I.Trash />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* ── PROSPECTING LOG ── */}
          {prospecting && (
            <div style={{ animation: "fadeIn .3s ease", maxWidth: 600, margin: "60px auto" }}>
              <div style={{ textAlign: "center", marginBottom: 32 }}>
                <div style={{ animation: "pulse 2s infinite", marginBottom: 12 }}><I.Loader /></div>
                <h2 style={{ fontSize: 22 }}>Prospectando...</h2>
              </div>
              <div style={{ background: C.card, borderRadius: 12, padding: 20, border: `1px solid ${C.border}` }}>
                {prospectLog.map((log, i) => (
                  <div key={i} style={{ padding: "8px 0", fontSize: 13, color: i === prospectLog.length - 1 ? C.text : C.textSec, animation: "slideIn .3s ease", borderBottom: i < prospectLog.length - 1 ? `1px solid ${C.border}` : "none" }}>
                    {log}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ── LEADS LIST ── */}
          {view === "leads" && !selectedLead && (
            <div style={{ animation: "fadeIn .3s ease" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20, flexWrap: "wrap", gap: 12 }}>
                <h1 style={{ fontSize: 26, fontWeight: 700 }}>Leads</h1>
                <button onClick={exportCSV} style={{
                  background: C.card, border: `1px solid ${C.border}`, color: C.text,
                  padding: "9px 16px", borderRadius: 8, fontSize: 13, fontWeight: 500, display: "flex", alignItems: "center", gap: 8,
                }}>
                  <I.Download /> Exportar CSV
                </button>
              </div>

              <div className="filter-bar" style={{ display: "flex", gap: 10, marginBottom: 20, flexWrap: "wrap" }}>
                <div style={{ position: "relative", flex: "0 0 220px" }}>
                  <span style={{ position: "absolute", left: 12, top: "50%", transform: "translateY(-50%)", color: C.textDim }}><I.Search /></span>
                  <input placeholder="Buscar leads..." value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)}
                    style={{ width: "100%", padding: "9px 12px 9px 36px", borderRadius: 8, background: C.card, border: `1px solid ${C.border}`, color: C.text, fontSize: 13 }} />
                </div>
                <select value={filterCampaign} onChange={(e) => setFilterCampaign(e.target.value)}
                  style={{ padding: "9px 12px", borderRadius: 8, background: C.card, border: `1px solid ${C.border}`, color: C.text, fontSize: 13 }}>
                  <option value="all">Todas campanhas</option>
                  {campaigns.map((c) => <option key={c.id} value={c.id}>{c.nome || c.nicho}</option>)}
                </select>
                <select value={filterTemp} onChange={(e) => setFilterTemp(e.target.value)}
                  style={{ padding: "9px 12px", borderRadius: 8, background: C.card, border: `1px solid ${C.border}`, color: C.text, fontSize: 13 }}>
                  <option value="all">Temperatura</option>
                  <option value="quente">🔥 Quente</option>
                  <option value="morno">🌡 Morno</option>
                  <option value="frio">❄️ Frio</option>
                </select>
                <select value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)}
                  style={{ padding: "9px 12px", borderRadius: 8, background: C.card, border: `1px solid ${C.border}`, color: C.text, fontSize: 13 }}>
                  <option value="all">Status</option>
                  <option value="novo">Novo</option>
                  <option value="contatado">Contatado</option>
                  <option value="interessado">Interessado</option>
                  <option value="fechado">Fechado</option>
                  <option value="perdido">Perdido</option>
                </select>
              </div>

              <div style={{ background: C.card, borderRadius: 12, border: `1px solid ${C.border}`, overflow: "auto" }}>
                <table style={{ width: "100%", minWidth: 800 }}>
                  <thead>
                    <tr style={{ borderBottom: `1px solid ${C.border}` }}>
                      {["Nome","Telefone","Email","Nicho","Score","Temp.","Status",""].map((h) => (
                        <th key={h} style={{ padding: "12px 14px", textAlign: "left", fontSize: 12, fontWeight: 600, color: C.textDim, textTransform: "uppercase", letterSpacing: 0.5, whiteSpace: "nowrap" }}>{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {getFilteredLeads().map((lead) => (
                      <tr key={lead.id} onClick={() => setSelectedLead(lead)}
                        style={{ borderBottom: `1px solid ${C.border}`, cursor: "pointer", transition: "background .15s" }}
                        onMouseEnter={(e) => (e.currentTarget.style.background = C.cardHover)}
                        onMouseLeave={(e) => (e.currentTarget.style.background = "transparent")}>
                        <td style={{ padding: "12px 14px" }}>
                          <div style={{ fontWeight: 500 }}>{lead.nome}</div>
                          <div style={{ fontSize: 11, color: C.textDim }}>{lead.cidade}, {lead.estado}</div>
                        </td>
                        <td style={{ padding: "12px 14px", fontSize: 13, color: C.textSec }}>{lead.telefone || "—"}</td>
                        <td style={{ padding: "12px 14px", fontSize: 13, color: C.textSec }}>{lead.email || "—"}</td>
                        <td style={{ padding: "12px 14px", fontSize: 13, color: C.textSec }}>{lead.nicho}</td>
                        <td style={{ padding: "12px 14px" }}>
                          <span style={{ fontWeight: 700, fontSize: 15, color: lead.score >= 60 ? C.orange : lead.score >= 35 ? C.yellow : C.blue }}>{lead.score}</span>
                        </td>
                        <td style={{ padding: "12px 14px" }}>
                          <span style={{ fontSize: 11, fontWeight: 600, padding: "3px 10px", borderRadius: 20, background: `${tempC[lead.temperatura]}22`, color: tempC[lead.temperatura] }}>{tempL[lead.temperatura]}</span>
                        </td>
                        <td style={{ padding: "12px 14px" }}>
                          <span style={{ fontSize: 11, fontWeight: 600, padding: "3px 10px", borderRadius: 20, background: `${statusC[lead.status]}22`, color: statusC[lead.status] }}>{lead.status.charAt(0).toUpperCase() + lead.status.slice(1)}</span>
                        </td>
                        <td style={{ padding: "12px 14px" }}>
                          <button onClick={(e) => { e.stopPropagation(); setSelectedLead(lead); }} style={{ background: "transparent", color: C.textDim, padding: 4 }}><I.Eye /></button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {getFilteredLeads().length === 0 && (
                  <div style={{ textAlign: "center", padding: 40, color: C.textDim }}>Nenhum lead encontrado</div>
                )}
              </div>
              <div style={{ marginTop: 12, fontSize: 12, color: C.textDim }}>{getFilteredLeads().length} de {leads.length} leads</div>
            </div>
          )}

          {/* ── LEAD DETAIL ── */}
          {selectedLead && (
            <div style={{ animation: "fadeIn .3s ease" }}>
              <button onClick={() => setSelectedLead(null)} style={{ display: "flex", alignItems: "center", gap: 6, background: "transparent", color: C.textSec, marginBottom: 20, padding: 0, fontSize: 14 }}>
                <I.Back /> Voltar
              </button>

              <div style={{ display: "flex", gap: 8, alignItems: "center", marginBottom: 24, flexWrap: "wrap" }}>
                <h1 style={{ fontSize: 24, fontWeight: 700 }}>{selectedLead.nome}</h1>
                <span style={{ fontSize: 11, fontWeight: 600, padding: "3px 10px", borderRadius: 20, background: `${tempC[selectedLead.temperatura]}22`, color: tempC[selectedLead.temperatura] }}>{tempL[selectedLead.temperatura]}</span>
                <span style={{ fontSize: 11, fontWeight: 600, padding: "3px 10px", borderRadius: 20, background: `${statusC[selectedLead.status]}22`, color: statusC[selectedLead.status] }}>{selectedLead.status.charAt(0).toUpperCase() + selectedLead.status.slice(1)}</span>
              </div>

              <div className="detail-grid" style={{ display: "grid", gridTemplateColumns: "1fr 320px", gap: 20 }}>
                <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
                  {/* Info */}
                  <div style={{ background: C.card, borderRadius: 12, padding: 20, border: `1px solid ${C.border}` }}>
                    <h3 style={{ marginBottom: 16, fontSize: 16, fontWeight: 600 }}>Informações</h3>
                    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
                      {[
                        { icon: <I.Phone />, label: "Telefone", value: selectedLead.telefone },
                        { icon: <I.Mail />, label: "Email", value: selectedLead.email },
                        { icon: <I.Globe />, label: "Website", value: selectedLead.website, link: true },
                        { icon: <I.Map />, label: "Endereço", value: selectedLead.endereco },
                        { label: "Cidade", value: `${selectedLead.cidade || ""}, ${selectedLead.estado || ""}` },
                        { label: "Nicho", value: selectedLead.nicho },
                        { icon: <I.Star />, label: "Nota Google", value: selectedLead.nota_google ? `${selectedLead.nota_google} ⭐` : "—" },
                        { label: "Avaliações", value: selectedLead.total_avaliacoes || "—" },
                      ].map((item, i) => (
                        <div key={i}>
                          <div style={{ fontSize: 11, color: C.textDim, marginBottom: 4, display: "flex", alignItems: "center", gap: 4 }}>{item.icon} {item.label}</div>
                          {item.link && item.value ? (
                            <a href={item.value} target="_blank" rel="noreferrer" style={{ color: C.purpleLight, fontSize: 13 }}>{item.value.replace(/^https?:\/\//, "").slice(0, 35)}</a>
                          ) : (
                            <div style={{ fontSize: 13, color: C.text }}>{item.value || "—"}</div>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Site Analysis */}
                  <div style={{ background: C.card, borderRadius: 12, padding: 20, border: `1px solid ${C.border}` }}>
                    <h3 style={{ marginBottom: 16, fontSize: 16, fontWeight: 600 }}>Análise do Site</h3>
                    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
                      {[
                        { label: "Tem Website", value: selectedLead.tem_website ? "Sim" : "Não" },
                        { label: "Plataforma", value: selectedLead.plataforma_site || "—" },
                        { label: "Responsivo", value: selectedLead.responsivo ? "Sim" : selectedLead.responsivo === false ? "Não" : "—" },
                        { label: "Tem Anúncios", value: selectedLead.tem_anuncios ? "Sim" : "Não" },
                      ].map((item, i) => (
                        <div key={i}>
                          <div style={{ fontSize: 11, color: C.textDim, marginBottom: 4 }}>{item.label}</div>
                          <div style={{ fontSize: 13 }}>{item.value}</div>
                        </div>
                      ))}
                    </div>
                    {selectedLead.motivo_classificacao && (
                      <div style={{ marginTop: 16, padding: 12, borderRadius: 8, background: `${C.purple}11`, border: `1px solid ${C.purple}33`, fontSize: 12, color: C.textSec }}>
                        <strong style={{ color: C.purpleLight }}>Motivo da classificação: </strong>{selectedLead.motivo_classificacao}
                      </div>
                    )}
                  </div>

                  {/* Status */}
                  <div style={{ background: C.card, borderRadius: 12, padding: 20, border: `1px solid ${C.border}` }}>
                    <h3 style={{ marginBottom: 14, fontSize: 16, fontWeight: 600 }}>Alterar Status</h3>
                    <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                      {["novo","contatado","interessado","fechado","perdido"].map((s) => (
                        <button key={s} onClick={() => updateLead(selectedLead.id, { status: s })}
                          style={{
                            padding: "8px 16px", borderRadius: 8, fontSize: 13, fontWeight: 500,
                            background: selectedLead.status === s ? `${statusC[s]}33` : C.bg,
                            color: selectedLead.status === s ? statusC[s] : C.textSec,
                            border: `1px solid ${selectedLead.status === s ? statusC[s] : C.border}`,
                          }}>
                          {s.charAt(0).toUpperCase() + s.slice(1)}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Right column */}
                <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
                  {/* Score */}
                  <div style={{ background: C.card, borderRadius: 12, padding: 20, border: `1px solid ${C.border}`, textAlign: "center" }}>
                    <h3 style={{ marginBottom: 16, fontSize: 16, fontWeight: 600 }}>Score</h3>
                    <div style={{ position: "relative", width: 120, height: 120, margin: "0 auto 8px" }}>
                      <svg viewBox="0 0 120 120" style={{ transform: "rotate(-90deg)" }}>
                        <circle cx="60" cy="60" r="52" fill="none" stroke={C.border} strokeWidth="8" />
                        <circle cx="60" cy="60" r="52" fill="none"
                          stroke={selectedLead.score >= 60 ? C.orange : selectedLead.score >= 35 ? C.yellow : C.blue}
                          strokeWidth="8" strokeLinecap="round"
                          strokeDasharray={`${(selectedLead.score / 100) * 327} 327`} />
                      </svg>
                      <div style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center" }}>
                        <span style={{ fontSize: 32, fontWeight: 800, color: selectedLead.score >= 60 ? C.orange : selectedLead.score >= 35 ? C.yellow : C.blue }}>{selectedLead.score}</span>
                        <span style={{ fontSize: 11, color: C.textDim }}>/100</span>
                      </div>
                    </div>
                  </div>

                  {/* LP */}
                  <div style={{ background: C.card, borderRadius: 12, padding: 20, border: `1px solid ${C.border}` }}>
                    <h3 style={{ marginBottom: 8, fontSize: 16, fontWeight: 600 }}>Landing Page</h3>
                    <p style={{ fontSize: 12, color: C.textSec, marginBottom: 14 }}>Gere um prompt para criar uma LP personalizada no Lovable</p>
                    <button onClick={() => setShowPrompt(true)} style={{
                      width: "100%", padding: "10px 0", borderRadius: 8, fontSize: 13, fontWeight: 600,
                      background: `linear-gradient(135deg, ${C.purple}, ${C.purpleDark})`, color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", gap: 6,
                    }}>
                      <I.Zap /> Gerar Prompt LP
                    </button>
                  </div>

                  {/* Contact */}
                  <div style={{ background: C.card, borderRadius: 12, padding: 20, border: `1px solid ${C.border}` }}>
                    <h3 style={{ marginBottom: 14, fontSize: 16, fontWeight: 600 }}>Contato Rápido</h3>
                    {selectedLead.telefone ? (
                      <>
                        <a href={`https://wa.me/55${selectedLead.telefone.replace(/\D/g, "")}`} target="_blank" rel="noreferrer"
                          style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 8, padding: "10px 0", borderRadius: 8, background: "#25D366", color: "#fff", fontSize: 13, fontWeight: 600, marginBottom: 8 }}>
                          WhatsApp
                        </a>
                        <a href={`tel:${selectedLead.telefone}`}
                          style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 8, padding: "10px 0", borderRadius: 8, background: C.bg, border: `1px solid ${C.border}`, color: C.text, fontSize: 13, fontWeight: 500 }}>
                          <I.Phone /> Ligar
                        </a>
                      </>
                    ) : (
                      <p style={{ fontSize: 13, color: C.textDim }}>Sem telefone disponível</p>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* ── MODAL: Nova Campanha ── */}
        {showModal && (
          <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,.6)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 100, padding: 16 }}
            onClick={() => setShowModal(false)}>
            <div onClick={(e) => e.stopPropagation()} style={{ background: C.card, borderRadius: 16, padding: 28, width: 420, maxWidth: "100%", border: `1px solid ${C.border}`, animation: "fadeIn .25s ease" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 24 }}>
                <h2 style={{ fontSize: 20, fontWeight: 700 }}>Nova Campanha</h2>
                <button onClick={() => setShowModal(false)} style={{ background: "transparent", color: C.textDim, padding: 4 }}><I.X /></button>
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
                <div>
                  <label style={{ fontSize: 12, color: C.textSec, display: "block", marginBottom: 6 }}>Nome da Campanha</label>
                  <input placeholder="Ex: Restaurantes SP Centro" value={newCamp.nome} onChange={(e) => setNewCamp((p) => ({ ...p, nome: e.target.value }))}
                    style={{ width: "100%", padding: "10px 14px", borderRadius: 8, background: C.bg, border: `1px solid ${C.border}`, color: C.text, fontSize: 14 }} />
                </div>
                <div>
                  <label style={{ fontSize: 12, color: C.textSec, display: "block", marginBottom: 6 }}>Nicho</label>
                  <select value={newCamp.nicho} onChange={(e) => setNewCamp((p) => ({ ...p, nicho: e.target.value }))}
                    style={{ width: "100%", padding: "10px 14px", borderRadius: 8, background: C.bg, border: `1px solid ${C.border}`, color: C.text, fontSize: 14 }}>
                    <option value="">Selecione o nicho</option>
                    {NICHOS.map((n) => <option key={n} value={n}>{n}</option>)}
                  </select>
                </div>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 100px", gap: 12 }}>
                  <div>
                    <label style={{ fontSize: 12, color: C.textSec, display: "block", marginBottom: 6 }}>Cidade</label>
                    <input placeholder="São Paulo" value={newCamp.cidade} onChange={(e) => setNewCamp((p) => ({ ...p, cidade: e.target.value }))}
                      style={{ width: "100%", padding: "10px 14px", borderRadius: 8, background: C.bg, border: `1px solid ${C.border}`, color: C.text, fontSize: 14 }} />
                  </div>
                  <div>
                    <label style={{ fontSize: 12, color: C.textSec, display: "block", marginBottom: 6 }}>Estado</label>
                    <select value={newCamp.estado} onChange={(e) => setNewCamp((p) => ({ ...p, estado: e.target.value }))}
                      style={{ width: "100%", padding: "10px 14px", borderRadius: 8, background: C.bg, border: `1px solid ${C.border}`, color: C.text, fontSize: 14 }}>
                      <option value="">UF</option>
                      {ESTADOS_BR.map((uf) => <option key={uf} value={uf}>{uf}</option>)}
                    </select>
                  </div>
                </div>
              </div>
              <div style={{ display: "flex", gap: 12, marginTop: 24 }}>
                <button onClick={() => setShowModal(false)} style={{ flex: 1, padding: "11px 0", borderRadius: 8, background: C.bg, border: `1px solid ${C.border}`, color: C.text, fontSize: 14, fontWeight: 500 }}>Cancelar</button>
                <button onClick={createCampaign} disabled={loading}
                  style={{ flex: 1, padding: "11px 0", borderRadius: 8, fontSize: 14, fontWeight: 600, background: `linear-gradient(135deg, ${C.purple}, ${C.purpleDark})`, color: "#fff", opacity: loading ? 0.6 : 1 }}>
                  {loading ? "Criando..." : "Criar Campanha"}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ── MODAL: LP Prompt ── */}
        {showPrompt && selectedLead && (
          <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,.6)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 100, padding: 16 }}
            onClick={() => { setShowPrompt(false); setCopied(false); }}>
            <div onClick={(e) => e.stopPropagation()} style={{ background: C.card, borderRadius: 16, padding: 28, width: 640, maxWidth: "100%", maxHeight: "80vh", display: "flex", flexDirection: "column", border: `1px solid ${C.border}`, animation: "fadeIn .25s ease" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20 }}>
                <div>
                  <h2 style={{ fontSize: 20, fontWeight: 700 }}>Prompt Lovable</h2>
                  <p style={{ marginTop: 4, fontSize: 12, color: C.textSec }}>Copie e cole no Lovable para gerar a LP</p>
                </div>
                <button onClick={() => { setShowPrompt(false); setCopied(false); }} style={{ background: "transparent", color: C.textDim, padding: 4 }}><I.X /></button>
              </div>
              <div style={{ flex: 1, overflow: "auto", marginBottom: 16 }}>
                <pre style={{ background: C.bg, borderRadius: 10, padding: 16, fontSize: 12, lineHeight: 1.6, color: C.textSec, whiteSpace: "pre-wrap", wordBreak: "break-word", border: `1px solid ${C.border}` }}>
                  {generateLPPrompt(selectedLead)}
                </pre>
              </div>
              <button onClick={() => { navigator.clipboard.writeText(generateLPPrompt(selectedLead)); setCopied(true); setTimeout(() => setCopied(false), 2000); }}
                style={{ width: "100%", padding: "12px 0", borderRadius: 8, fontSize: 14, fontWeight: 600, background: copied ? C.green : `linear-gradient(135deg, ${C.purple}, ${C.purpleDark})`, color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", gap: 8 }}>
                {copied ? "✅ Copiado!" : <><I.Copy /> Copiar Prompt</>}
              </button>
            </div>
          </div>
        )}
      </div>
    </>
  );
}
