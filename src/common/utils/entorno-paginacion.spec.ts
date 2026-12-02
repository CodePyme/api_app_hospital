import { esDominioLocal, esEntornoDesarrollo } from './entorno.util';
import { LIMITE_MAXIMO_PAGINA, normalizarPaginacion } from './paginacion.util';

describe('entorno.util', () => {
  const entornoOriginal = process.env.ENTORNO;
  afterAll(() => {
    process.env.ENTORNO = entornoOriginal;
  });

  it('solo considera desarrollo los valores explícitos (falla cerrado)', () => {
    process.env.ENTORNO = 'development';
    expect(esEntornoDesarrollo()).toBe(true);
    process.env.ENTORNO = 'qa';
    expect(esEntornoDesarrollo()).toBe(false);
    delete process.env.ENTORNO;
    expect(esEntornoDesarrollo()).toBe(false);
  });

  it('reconoce dominios locales', () => {
    expect(esDominioLocal('localhost')).toBe(true);
    expect(esDominioLocal('app.localhost')).toBe(true);
    expect(esDominioLocal('127.0.0.1')).toBe(true);
    expect(esDominioLocal('portalpacientesf.codepyme.io')).toBe(false);
  });
});

describe('normalizarPaginacion', () => {
  it('acota el límite y corrige valores inválidos', () => {
    expect(normalizarPaginacion('2', '100000')).toEqual({
      pagina: 2,
      limite: LIMITE_MAXIMO_PAGINA,
    });
    expect(normalizarPaginacion('-5', 'abc')).toEqual({
      pagina: 1,
      limite: 10,
    });
  });
});
