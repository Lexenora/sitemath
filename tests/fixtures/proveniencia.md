# Dados numéricos para regressão

Consulta em 20/12/2026. As amostras locais em `tests/runtime.test.ts` usam apenas fatos numéricos públicos. Não reproduzem as tabelas ou textos originais e não precisam de rede.

- [Censo dos EUA de 2020](https://www.census.gov/library/stories/2021/04/2020-census-data-release.html). População para repartição de cadeiras dos 50 estados. Remoção dos separadores de milhar. Os dois componentes e o total publicado permitem testar a soma contra um valor independente. O Census Bureau permite o [uso e reúso dos dados abertos](https://www.census.gov/about/policies/open-gov.html).
- [USGS, maiores terremotos desde 1900](https://www.usgs.gov/programs/earthquake-hazards/science/20-largest-earthquakes-world-1900). Magnitudes de Valdivia, Maule e Unimak sem arredondamento adicional. Os extremos conhecidos verificam a ordem decimal. [Política de créditos do USGS](https://www.usgs.gov/information-policies-and-instructions/copyrights-and-credits). As estimativas científicas originais têm referências próprias na tabela.
