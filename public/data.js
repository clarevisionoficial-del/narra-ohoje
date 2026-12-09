// Produtos pré-configurados (o lojista só coloca o preço) e temas de fundo.

export const PRESET_PRODUCTS = [
  // Ceia de Natal
  { cat: 'Ceia de Natal', name: 'Panetone 400g', emoji: '🍞', unit: 'un' },
  { cat: 'Ceia de Natal', name: 'Chocotone 400g', emoji: '🍫', unit: 'un' },
  { cat: 'Ceia de Natal', name: 'Chester', emoji: '🍗', unit: 'kg' },
  { cat: 'Ceia de Natal', name: 'Peru de Natal', emoji: '🦃', unit: 'kg' },
  { cat: 'Ceia de Natal', name: 'Pernil Suíno', emoji: '🍖', unit: 'kg' },
  { cat: 'Ceia de Natal', name: 'Tender', emoji: '🍖', unit: 'kg' },
  { cat: 'Ceia de Natal', name: 'Bacalhau', emoji: '🐟', unit: 'kg' },
  { cat: 'Ceia de Natal', name: 'Castanhas', emoji: '🌰', unit: 'pct' },
  { cat: 'Ceia de Natal', name: 'Uva Passa', emoji: '🍇', unit: 'pct' },
  { cat: 'Ceia de Natal', name: 'Farofa Pronta', emoji: '🥣', unit: 'pct' },
  { cat: 'Ceia de Natal', name: 'Azeite Extra Virgem 500ml', emoji: '🫒', unit: 'un' },
  { cat: 'Ceia de Natal', name: 'Espumante', emoji: '🍾', unit: 'un' },
  { cat: 'Ceia de Natal', name: 'Vinho Tinto', emoji: '🍷', unit: 'un' },
  // Mercearia
  { cat: 'Mercearia', name: 'Arroz 5kg', emoji: '🍚', unit: 'un' },
  { cat: 'Mercearia', name: 'Feijão 1kg', emoji: '🫘', unit: 'un' },
  { cat: 'Mercearia', name: 'Açúcar 1kg', emoji: '🧂', unit: 'un' },
  { cat: 'Mercearia', name: 'Café 500g', emoji: '☕', unit: 'un' },
  { cat: 'Mercearia', name: 'Óleo de Soja 900ml', emoji: '🫗', unit: 'un' },
  { cat: 'Mercearia', name: 'Macarrão 500g', emoji: '🍝', unit: 'un' },
  { cat: 'Mercearia', name: 'Leite Condensado', emoji: '🥫', unit: 'un' },
  { cat: 'Mercearia', name: 'Creme de Leite', emoji: '🥫', unit: 'un' },
  { cat: 'Mercearia', name: 'Biscoito Recheado', emoji: '🍪', unit: 'un' },
  // Bebidas
  { cat: 'Bebidas', name: 'Cerveja Lata 350ml', emoji: '🍺', unit: 'un' },
  { cat: 'Bebidas', name: 'Refrigerante 2L', emoji: '🥤', unit: 'un' },
  { cat: 'Bebidas', name: 'Água Mineral 1,5L', emoji: '💧', unit: 'un' },
  { cat: 'Bebidas', name: 'Suco 1L', emoji: '🧃', unit: 'un' },
  // Açougue
  { cat: 'Açougue', name: 'Picanha', emoji: '🥩', unit: 'kg' },
  { cat: 'Açougue', name: 'Alcatra', emoji: '🥩', unit: 'kg' },
  { cat: 'Açougue', name: 'Frango Inteiro', emoji: '🍗', unit: 'kg' },
  { cat: 'Açougue', name: 'Linguiça Toscana', emoji: '🌭', unit: 'kg' },
  // Hortifrúti
  { cat: 'Hortifrúti', name: 'Uva', emoji: '🍇', unit: 'kg' },
  { cat: 'Hortifrúti', name: 'Maçã', emoji: '🍎', unit: 'kg' },
  { cat: 'Hortifrúti', name: 'Banana', emoji: '🍌', unit: 'kg' },
  { cat: 'Hortifrúti', name: 'Abacaxi', emoji: '🍍', unit: 'un' },
  { cat: 'Hortifrúti', name: 'Melancia', emoji: '🍉', unit: 'kg' },
  { cat: 'Hortifrúti', name: 'Tomate', emoji: '🍅', unit: 'kg' },
  { cat: 'Hortifrúti', name: 'Batata', emoji: '🥔', unit: 'kg' },
  { cat: 'Hortifrúti', name: 'Cebola', emoji: '🧅', unit: 'kg' },
  // Frios e padaria
  { cat: 'Frios e Padaria', name: 'Queijo Muçarela', emoji: '🧀', unit: 'kg' },
  { cat: 'Frios e Padaria', name: 'Presunto', emoji: '🥓', unit: 'kg' },
  { cat: 'Frios e Padaria', name: 'Pão Francês', emoji: '🥖', unit: 'kg' },
  { cat: 'Frios e Padaria', name: 'Manteiga 200g', emoji: '🧈', unit: 'un' },
  { cat: 'Frios e Padaria', name: 'Ovos', emoji: '🥚', unit: 'dz' },
  { cat: 'Frios e Padaria', name: 'Leite 1L', emoji: '🥛', unit: 'un' },
  { cat: 'Frios e Padaria', name: 'Sorvete 2L', emoji: '🍨', unit: 'un' },
  // Limpeza
  { cat: 'Limpeza', name: 'Sabão em Pó 1kg', emoji: '🧺', unit: 'un' },
  { cat: 'Limpeza', name: 'Detergente 500ml', emoji: '🧴', unit: 'un' },
  { cat: 'Limpeza', name: 'Papel Higiênico 12 rolos', emoji: '🧻', unit: 'pct' },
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
