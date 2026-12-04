import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * Busca dados da API ao abrir a tela e sempre que `buscar` mudar.
 * Cancela a busca anterior se outra começar (ex.: trocar de dia rápido).
 * `atualizar({ silencioso: true })` busca de novo sem "Carregando…" e sem trocar a tela por erro.
 */
export default function useConsulta(buscar, inicial) {
  const [dados, setDados] = useState(inicial);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState('');
  const consulta = useRef(null);

  const atualizar = useCallback(
    async ({ silencioso = false } = {}) => {
      consulta.current?.abort();
      const controle = new AbortController();
      consulta.current = controle;
      if (!silencioso) setCarregando(true);
      try {
        setDados(await buscar(controle.signal));
        setErro('');
      } catch (falha) {
        if (falha.name !== 'AbortError' && !silencioso) setErro(falha.message);
      } finally {
        if (consulta.current === controle) setCarregando(false);
      }
    },
    [buscar],
  );

  useEffect(() => {
    atualizar();
    return () => consulta.current?.abort();
  }, [atualizar]);

  return { dados, carregando, erro, atualizar };
}
