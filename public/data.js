// Produtos pré-configurados com foto real sem fundo (o lojista só coloca o preço) e temas de fundo.

export const PRESET_PRODUCTS = [
  // Ceia de Natal
  { id: 'panetone', cat: 'Ceia de Natal', name: 'Panetone 400g', unit: 'un', img: 'produtos/panetone.webp' },
  { id: 'chocotone', cat: 'Ceia de Natal', name: 'Chocotone 400g', unit: 'un', img: 'produtos/chocotone.webp' },
  { id: 'chester', cat: 'Ceia de Natal', name: 'Chester', unit: 'kg', img: 'produtos/chester.webp' },
  { id: 'peru', cat: 'Ceia de Natal', name: 'Peru de Natal', unit: 'kg', img: 'produtos/peru.webp' },
  { id: 'pernil', cat: 'Ceia de Natal', name: 'Pernil Suíno', unit: 'kg', img: 'produtos/pernil.webp' },
  { id: 'tender', cat: 'Ceia de Natal', name: 'Tender', unit: 'kg', img: 'produtos/tender.webp' },
  { id: 'bacalhau', cat: 'Ceia de Natal', name: 'Bacalhau', unit: 'kg', img: 'produtos/bacalhau.webp' },
  { id: 'castanhas', cat: 'Ceia de Natal', name: 'Mix de Castanhas', unit: 'pct', img: 'produtos/castanhas.webp' },
  { id: 'uva-passa', cat: 'Ceia de Natal', name: 'Uva Passa', unit: 'pct', img: 'produtos/uva-passa.webp' },
  { id: 'farofa', cat: 'Ceia de Natal', name: 'Farofa Pronta', unit: 'pct', img: 'produtos/farofa.webp' },
  { id: 'pessego', cat: 'Ceia de Natal', name: 'Pêssego em Calda', unit: 'un', img: 'produtos/pessego.webp' },
  { id: 'azeite', cat: 'Ceia de Natal', name: 'Azeite Extra Virgem 500ml', unit: 'un', img: 'produtos/azeite.webp' },
  { id: 'espumante', cat: 'Ceia de Natal', name: 'Espumante', unit: 'un', img: 'produtos/espumante.webp' },
  { id: 'vinho', cat: 'Ceia de Natal', name: 'Vinho Tinto', unit: 'un', img: 'produtos/vinho.webp' },
  // Mercearia
  { id: 'arroz', cat: 'Mercearia', name: 'Arroz 5kg', unit: 'un', img: 'produtos/arroz.webp' },
  { id: 'feijao', cat: 'Mercearia', name: 'Feijão Carioca 1kg', unit: 'un', img: 'produtos/feijao.webp' },
  { id: 'acucar', cat: 'Mercearia', name: 'Açúcar 1kg', unit: 'un', img: 'produtos/acucar.webp' },
  { id: 'cafe', cat: 'Mercearia', name: 'Café 500g', unit: 'un', img: 'produtos/cafe.webp' },
  { id: 'oleo', cat: 'Mercearia', name: 'Óleo de Soja 900ml', unit: 'un', img: 'produtos/oleo.webp' },
  { id: 'macarrao', cat: 'Mercearia', name: 'Macarrão 500g', unit: 'un', img: 'produtos/macarrao.webp' },
  { id: 'farinha', cat: 'Mercearia', name: 'Farinha de Trigo 1kg', unit: 'un', img: 'produtos/farinha.webp' },
  { id: 'leite-condensado', cat: 'Mercearia', name: 'Leite Condensado', unit: 'un', img: 'produtos/leite-condensado.webp' },
  { id: 'creme-de-leite', cat: 'Mercearia', name: 'Creme de Leite', unit: 'un', img: 'produtos/creme-de-leite.webp' },
  { id: 'biscoito', cat: 'Mercearia', name: 'Biscoito Recheado', unit: 'un', img: 'produtos/biscoito.webp' },
  // Bebidas
  { id: 'cerveja', cat: 'Bebidas', name: 'Cerveja Lata 350ml', unit: 'un', img: 'produtos/cerveja.webp' },
  { id: 'refrigerante', cat: 'Bebidas', name: 'Refrigerante 2L', unit: 'un', img: 'produtos/refrigerante.webp' },
  { id: 'agua', cat: 'Bebidas', name: 'Água Mineral 1,5L', unit: 'un', img: 'produtos/agua.webp' },
  { id: 'suco', cat: 'Bebidas', name: 'Suco de Laranja 1L', unit: 'un', img: 'produtos/suco.webp' },
  // Açougue
  { id: 'picanha', cat: 'Açougue', name: 'Picanha', unit: 'kg', img: 'produtos/picanha.webp' },
  { id: 'alcatra', cat: 'Açougue', name: 'Alcatra', unit: 'kg', img: 'produtos/alcatra.webp' },
  { id: 'carne-moida', cat: 'Açougue', name: 'Carne Moída', unit: 'kg', img: 'produtos/carne-moida.webp' },
  { id: 'frango', cat: 'Açougue', name: 'Frango Inteiro', unit: 'kg', img: 'produtos/frango.webp' },
  { id: 'linguica', cat: 'Açougue', name: 'Linguiça Toscana', unit: 'kg', img: 'produtos/linguica.webp' },
  // Hortifrúti
  { id: 'uva', cat: 'Hortifrúti', name: 'Uva', unit: 'kg', img: 'produtos/uva.webp' },
  { id: 'maca', cat: 'Hortifrúti', name: 'Maçã', unit: 'kg', img: 'produtos/maca.webp' },
  { id: 'banana', cat: 'Hortifrúti', name: 'Banana', unit: 'kg', img: 'produtos/banana.webp' },
  { id: 'abacaxi', cat: 'Hortifrúti', name: 'Abacaxi', unit: 'un', img: 'produtos/abacaxi.webp' },
  { id: 'melancia', cat: 'Hortifrúti', name: 'Melancia', unit: 'kg', img: 'produtos/melancia.webp' },
  { id: 'laranja', cat: 'Hortifrúti', name: 'Laranja', unit: 'kg', img: 'produtos/laranja.webp' },
  { id: 'tomate', cat: 'Hortifrúti', name: 'Tomate', unit: 'kg', img: 'produtos/tomate.webp' },
  { id: 'batata', cat: 'Hortifrúti', name: 'Batata', unit: 'kg', img: 'produtos/batata.webp' },
  { id: 'cebola', cat: 'Hortifrúti', name: 'Cebola', unit: 'kg', img: 'produtos/cebola.webp' },
  // Laticínios e Padaria
  { id: 'leite', cat: 'Laticínios e Padaria', name: 'Leite 1L', unit: 'un', img: 'produtos/leite.webp' },
  { id: 'iogurte', cat: 'Laticínios e Padaria', name: 'Iogurte 1L', unit: 'un', img: 'produtos/iogurte.webp' },
  { id: 'manteiga', cat: 'Laticínios e Padaria', name: 'Manteiga 200g', unit: 'un', img: 'produtos/manteiga.webp' },
  { id: 'margarina', cat: 'Laticínios e Padaria', name: 'Margarina 500g', unit: 'un', img: 'produtos/margarina.webp' },
  { id: 'queijo', cat: 'Laticínios e Padaria', name: 'Queijo Muçarela', unit: 'kg', img: 'produtos/queijo.webp' },
  { id: 'presunto', cat: 'Laticínios e Padaria', name: 'Presunto', unit: 'kg', img: 'produtos/presunto.webp' },
  { id: 'ovos', cat: 'Laticínios e Padaria', name: 'Ovos', unit: 'dz', img: 'produtos/ovos.webp' },
  { id: 'pao', cat: 'Laticínios e Padaria', name: 'Pão Francês', unit: 'kg', img: 'produtos/pao.webp' },
  // Limpeza
  { id: 'sabao-po', cat: 'Limpeza', name: 'Sabão em Pó 1kg', unit: 'un', img: 'produtos/sabao-po.webp' },
  { id: 'detergente', cat: 'Limpeza', name: 'Detergente 500ml', unit: 'un', img: 'produtos/detergente.webp' },
  { id: 'amaciante', cat: 'Limpeza', name: 'Amaciante 2L', unit: 'un', img: 'produtos/amaciante.webp' },
  { id: 'papel', cat: 'Limpeza', name: 'Papel Higiênico 12 rolos', unit: 'pct', img: 'produtos/papel.webp' },
];

export const UNITS = {
  un:  { label: 'unidade', short: '',     spoken: '' },
  kg:  { label: 'quilo',   short: '/kg',  spoken: ' o quilo' },
  pct: { label: 'pacote',  short: '/pct', spoken: '' },
  dz:  { label: 'dúzia',   short: '/dz',  spoken: ' a dúzia' },
  cx:  { label: 'caixa',   short: '/cx',  spoken: ' a caixa' },
};

// type: radial | candy | rays | image
export const THEMES = [
  { id: 'natal-classico', name: 'Natal Clássico', natal: true, type: 'radial', c1: '#d7262f', c2: '#6e0a12',
    accent: '#ffd34d', priceBg: '#ffd34d', priceFg: '#a10d18', text: '#ffffff', snow: true, lights: true, title: 'OFERTAS DE NATAL' },
  { id: 'natal-verde', name: 'Natal Verde', natal: true, type: 'radial', c1: '#1f8a4c', c2: '#063d22',
    accent: '#ffcf3f', priceBg: '#e3242b', priceFg: '#ffffff', text: '#ffffff', snow: true, lights: true, title: 'ESPECIAL DE NATAL' },
  { id: 'noite-feliz', name: 'Noite Feliz', natal: true, type: 'radial', c1: '#2a3a8f', c2: '#0b0f33',
    accent: '#ffe27a', priceBg: '#ffe27a', priceFg: '#1b2266', text: '#ffffff', snow: true, stars: true, moon: true, title: 'OFERTAS DE NATAL' },
  { id: 'natal-dourado', name: 'Natal Dourado', natal: true, type: 'radial', c1: '#7a0f24', c2: '#25040b',
    accent: '#f3c969', priceBg: '#f3c969', priceFg: '#5a0a1a', text: '#fff7e6', sparkles: true, lights: true, title: 'CEIA DE NATAL' },
  { id: 'natal-candy', name: 'Bengala Doce', natal: true, type: 'candy', c1: '#e01f2d', c2: '#ffffff',
    accent: '#0f7a3d', priceBg: '#0f7a3d', priceFg: '#ffffff', text: '#ffffff', snow: true, title: 'NATAL DE OFERTAS' },
  { id: 'ofertao', name: 'Ofertão Amarelo', natal: false, type: 'rays', c1: '#ffd600', c2: '#ffb300',
    accent: '#e3141b', priceBg: '#e3141b', priceFg: '#ffffff', text: '#1d1d1d', title: 'SUPER OFERTAS' },
  { id: 'hortifruti', name: 'Hortifrúti', natal: false, type: 'radial', c1: '#6cc04a', c2: '#1f6b2b',
    accent: '#ffe14d', priceBg: '#ff7a00', priceFg: '#ffffff', text: '#ffffff', title: 'FEIRA DE OFERTAS' },
  { id: 'acougue', name: 'Açougue', natal: false, type: 'radial', c1: '#3a0d0d', c2: '#0d0303',
    accent: '#ff3b30', priceBg: '#ff3b30', priceFg: '#ffffff', text: '#ffffff', sparkles: true, title: 'FESTIVAL DA CARNE' },
];

export const CUSTOM_THEME_BASE = {
  id: 'custom', name: 'Minha imagem', natal: false, type: 'image', c1: '#222', c2: '#000',
  accent: '#ffd34d', priceBg: '#e3141b', priceFg: '#ffffff', text: '#ffffff', title: 'OFERTAS',
};
