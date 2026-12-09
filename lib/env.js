// Lê variáveis de ambiente "limpas". Protege contra valores colados errado no painel da hospedagem,
// ex.: `OPENAI_API_KEY=sk-...`, com aspas, com espaço/quebra de linha, ou com outra variável grudada depois.
export function env(name) {
  let v = String(process.env[name] ?? '').trim();
  v = v.replace(new RegExp(`^${name}\\s*[=:]\\s*`, 'i'), ''); // "NOME=valor"
  v = v.replace(/^["'`]+|["'`]+$/g, '').trim();               // aspas
  v = v.split(/\s+/)[0] || '';                                  // corta no 1º espaço/quebra (chaves não têm espaço)
  return v.replace(/^["'`]+|["'`]+$/g, '');
}
