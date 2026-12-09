# Simulações salvas — entrega e continuidade

## Entrega e aceitação
- Guardar até dez simulações do modo atual, com nome opcional de até 60 caracteres. Salvar não modifica os campos atuais nem descarta registros antigos para abrir espaço.
- Guardar somente entradas: modo, formato/medidas/densidade ou proporção/total/unidade. Recalcular resultados com as mesmas funções usadas pela tela, sem confiar em resultados gravados.
- Restaurar o modo, formato e campos salvos; manter os campos do outro modo. Suportar os seis formatos e g/ml/kg já existentes.
- Dados locais na chave colmeia.resina.simulations.v1, formato version:1/items. Refresh na mesma origem mantém a lista; não há backend, conta ou sincronização entre dispositivos.
- Nome renderizado por textContent. Remoção exige confirmação e preserva outras simulações/campos.
- Entradas inválidas e resultados não representáveis não são salvos. Falha de escrita preserva lista anterior e informa erro/retry; leitura inválida bloqueia escrita para não sobrescrever dados antigos. Não apaga registros corrompidos automaticamente; reinício opcional exige confirmação e oferece cópia local.

## Como testar
cd qa && npm install && npm test, com Node 22 e Chrome. São 81 Selenium (78 anteriores + três novos de validação explícita da densidade). Estado/CI final no PR da funcionalidade. Asserções usam resultados numéricos de referência e o formulário real. localStorage real em Chrome isolado; injeção de erro de escrita somente no teste.

## Dependência e limites
Parte de qa/test-automation, PR #1 ainda aberto. Revisar/integrar a suíte antes de retargetar a funcionalidade para main. Sem merge automático ou force-push, sem duplicar a suíte. Não há AGENTS.md no checkout ou ancestrais consultados.
A persistência depende da origem/permissão/quota do navegador e pode ser apagada ao limpar dados do site. file:// e embedding/checkout Tray não foram validados. Não valida durabilidade entre perfis/dispositivos ou densidade física. A proteção entre abas atuais tem o escopo descrito abaixo. Sem dados ou credenciais reais e sem serviços externos. Não há backend Java neste produto.

## Próximos passos
1. Comparação lado a lado entregue para o mesmo modo; componentes mantêm unidades originais por padrão e agora permitem unidade comum explícita g/kg. Conversão entre massa/volume continua fora do escopo.
2. Validar outros navegadores. Cópia, reinício e importação validada entregues abaixo; não há reparo/importação automática. Versões antigas/outros escritores continuam fora do protocolo de abas.

## Comparação de duas simulações
Seleções exigem registros distintos existentes e o mesmo modo. Uso permite diferentes formatos, mostrando medidas com cm/mm, densidade e massa em kg; componentes mostram proporção, total e A/B somente na mesma unidade g/ml/kg. Nenhuma conversão automática, gravação ou alteração do formulário. Cabeçalhos e valores usam textContent; tabela tem caption/headers e rolagem horizontal em espaços estreitos.

Recalcula pelos helpers existentes a partir das entradas salvas, sem confiar em resultados serializados. Trocar seleção ou atualizar a lista limpa a tabela para evitar resultado obsoleto. Cancelar remoção preserva comparação; remover selecionado limpa sua seleção, mantém o outro registro/seleção e o formulário.

Seis novos cenários Selenium: formatos com cm/mm/densidade/massas independentes e nome literal, componentes em cada uma das três unidades, recusa de seleção incompleta/mesmo registro/modos ou unidades diferentes, limpeza após seleção/remoção. Conferem armazenamento e campos antes/depois. Os 37 anteriores e o servidor de QA foram preservados. Não valida conversões entre unidades, comparação após concorrência entre abas ou integração Tray. Evidência final no PR #2/Actions.

## QA-CALC-001 — Cópia desatualizada sobrescrevia lista de outra aba
Reconfirmado em 32ca699 por inspeção e execução isolada de persist: a função escreve a lista em memória sem reler o armazenamento. Com lista externa A e cópia local B, a escrita anterior substitui A por B. A verificação isolada usa adaptador mínimo, não navegador real.

Entregue: antes de escrever, confere o conteúdo bruto conhecido com o atual. Conflito recarrega a lista, limpa comparação obsoleta e informa nova tentativa, sem alterar o formulário ou sobrescrever registros. Salvar/remover usam a mesma proteção. Quando disponível, navigator.locks.request serializa a conferência e escrita das abas cooperantes na mesma origem. A UI mostra Salvando... e bloqueia salvar/remover durante espera. Sem API, mantém a conferência antes da escrita e orienta usar uma única aba; esse fallback não garante exclusão mútua entre escritas simultâneas.

Aceitação: três novos cenários Selenium com duas abas da mesma sessão/origem: salvamento/remoção com cópia antiga e retry preservando registros; fila sob Web Lock real retido pelo teste, repetição bloqueada e dois escritores sem perda; ausência da API simulada com detecção de conflito sequencial. Os 43 anteriores mantêm as asserções, apenas aguardando o fim do estado ocupado na UI ao salvar/remover. localStorage e locks são reais no Chrome em loopback, sem backend ou novos serviços/dependências.

Limites: protocolo entre abas desta versão; não controla escritores externos/versões antigas que ignorem o lock, perfis/dispositivos ou processos fora da origem. Não há refresh passivo: consultas em aba ociosa mantêm sua cópia até reload ou tentativa de escrita. Falha/corrupção continua sem sobrescrita. Web Locks requer suporte/contexto apropriado; outros navegadores, file:// e Tray continuam pendentes. Referência consultada: https://developer.mozilla.org/en-US/docs/Web/API/Web_Locks_API. Evidência final no PR #2/Actions. Como testar: cd qa && npm install && npm test (Node 22 e Chrome).

## Cópia local e recuperação explícita
Baixar cópia local lê somente a chave da calculadora no momento do clique e solicita um arquivo simulacoes-resina.json com o conteúdo textual UTF-8, sem parse/normalização. Não afirma que o navegador concluiu o download nem importa/corrige o arquivo. Ausência de dados e falha de acesso são informadas sem alteração do armazenamento.

Reiniciar lista salva aparece somente após leitura bem-sucedida de conteúdo inválido. Não aparece em lista válida ou quando o armazenamento está inacessível. A confirmação informa o apagamento dos registros e orienta baixar cópia antes; cancelar mantém dados. Usa a mesma fila de escrita/lock e confere o conteúdo inválido observado antes de substituir pela lista vazia versionada. Se mudou em outra aba, recarrega e recusa o reinício. Mantém formulário, outras chaves e libera salvamento após sucesso.

Três novos cenários Selenium, total 49: download real no Chrome e conteúdo igual ao storage sem alterar formulário; cópia de texto inválido, cancelamento/reinício, preservação de campos/outra chave/cópia em arquivo e retomada de salvar; conflito com lista corrigida por outra aba sem apagamento. O suporte QA define diretório de downloads isolado por cenário e os testes aguardam o arquivo concluído no sistema de arquivos, sem simular Blob/URL/clique. Dados são fictícios; os 46 anteriores mantêm as asserções.

Limites: download depende do navegador/permissões e deve ser conferido pelo usuário antes de reiniciar. Reinício descarta o conteúdo inválido somente por decisão explícita, sem repará-lo; a cópia permanece um arquivo local, sem upload ou sincronização; importação explícita descrita abaixo. Outros navegadores, file:// e Tray não foram validados. A proteção entre abas mantém os limites do protocolo descrito acima. Como testar: cd qa && npm install && npm test (Node 22 e Chrome), evidências e cópias fictícias em qa/reports/ no artefato do Actions do PR #2.

## Importação local de cópias válidas
Entrega: controle de arquivo rotulado e botão Importar cópia. Lê somente o arquivo escolhido, JSON UTF-8 de até 128 KiB, sem HTTP/serviços novos. Reutiliza a validação version:1/items do armazenamento: até dez IDs únicos, nomes válidos e entradas positivas/representáveis dos formatos/unidades existentes. Campos desconhecidos e resultados fornecidos pelo arquivo são descartados; resultados continuam calculados pelos helpers da tela.

Aceitação: valida o arquivo inteiro antes de propor gravação. Adiciona novos registros na ordem do arquivo antes dos atuais, sem modificar registros atuais nem formulário. IDs existentes com nome/entradas idênticos são ignorados; ID com conteúdo diferente recusa tudo. Total combinado acima de dez também recusa tudo, sem descarte ou importação parcial. Cópia vazia/repetida informa que não há registros novos. Confirma a quantidade antes de gravar; cancelar mantém tudo. Limpa a seleção de arquivo para permitir nova tentativa.

Leitura mantém salvar/remover/exportar/reiniciar/importar ocupados; escrita usa persist e a mesma conferência/lock das demais operações. Conflito entre abas recarrega lista e recusa a operação; exige escolher o arquivo novamente para tentar. Falha de escrita mantém lista anterior. Lista atual ilegível/inválida não é substituída por importação: orienta conferir cópia e reiniciar explicitamente antes.

Regressões: 14 novos Selenium, total 63, preservando os 49 anteriores. Arquivos reais no input via WebDriver: round trip de cópia realmente baixada (dois modos), preservação, repetição sem duplicação e restauração com valores independentes; sem arquivo/vazio/cancelamento/retry; JSON quebrado, versão desconhecida, IDs repetidos, dimensão textual e formato desconhecido sem adição parcial; tamanho exato de 128 KiB e excesso; limite combinado; conflito de ID; quota injetada e recuperação; duas abas com lock real retido, conflito e retry; armazenamento atual corrompido; descarte de resultados/campos desconhecidos com recálculo. Não injeta FileList/Blob nem chama funções internas. Somente o erro de quota é simulado; armazenamento, leitura de arquivo, download e locks são reais no Chrome de QA.

Limites: não repara cópias inválidas, não faz merge de versões conflitantes nem substitui registros pelo ID. Sem sincronização/servidor/backend Java, outros navegadores e Tray pendentes. Mantém os limites do protocolo entre abas. Como testar: cd qa && npm install && npm test (Node 22/Chrome). Resultados finais no PR #2/Actions; arquivos são fictícios e ficam com JUnit em qa/reports/ no artefato. Referências de API: https://developer.mozilla.org/en-US/docs/Web/API/Blob/text e https://www.selenium.dev/documentation/webdriver/elements/file_upload/.

## Renomear uma simulação salva
Entrega: botão Renomear em cada registro. O prompt usa o nome salvo como valor inicial; cancelar, nome vazio após trim, mais de 60 caracteres ou nome igual não gravam. Nome válido altera somente o nome do registro, mantendo ID, entradas, ordem, quantidade, outros registros e formulário atual (incluindo nome do rascunho). Não exige restaurar/recalcular/recriar a simulação. Lista, opções e cabeçalhos continuam usando texto; renomear limpa a comparação antiga e mantém as seleções por ID para refazer a consulta.

Aceitação: persist usa a mesma conferência/lock das demais operações. Botões Renomear ficam desabilitados enquanto há leitura/escrita ocupada; erro de quota preserva nome/lista e permite retry. Aba desatualizada não sobrescreve nome alterado por outra aba: recarrega a lista, mantém campos e pede nova tentativa. Refresh e Restaurar usam o novo nome sem mudar os valores calculados.

Quatro regressões Selenium, total 67, com os 63 anteriores intactos: nome literal/trim, preservação/ordem/ID/formulário, comparação atualizada e refresh/restauração; cancelamento/vazio/61 caracteres/nome igual/limite de 60; quota simulada/retry; duas abas e espera sob Web Lock real, conflito e retry sem sobrescrever nome externo. UI, prompt, storage e lock reais no Chrome isolado; somente quota é simulada. Sintaxe/diff locais; evidência final no PR #2/Actions. Como testar: cd qa && npm install && npm test (Node 22 e Chrome).

Limites: renomear não edita medidas/proporção, não sincroniza dispositivos nem resolve automaticamente versões concorrentes. Importar uma cópia antiga com mesmo ID e nome diferente continua recusando conflito, por decisão explícita de preservação. Outros navegadores e Tray pendentes; sem backend Java ou serviços novos.


## Atualizar lista salva sem perder o cálculo em andamento

Entrega: botão Atualizar lista salva relê somente a chave das simulações, usando o mesmo leitor/validador da abertura da página. Exibe inclusões/renomeações/remoções de outra aba sem recarregar a página nem escrever no armazenamento. Mantém medidas, proporção, modo, unidade, resultados atuais e nome do rascunho; atualiza opções da comparação e limpa tabela obsoleta. Não é atualização passiva nem sincronização entre dispositivos.

Aceitação: lista válida atualiza a revisão conhecida para uma próxima gravação explícita; conteúdo inválido bloqueia escrita e oferece recuperação existente, sem reparar/apagar automaticamente. Remoção da chave mostra lista vazia, sem gravar uma substituta. Falha de leitura informa erro e permite tentar novamente; não oferece reinício quando a chave não foi lida. Durante leitura/importação ou gravação em espera o botão fica bloqueado pelo estado ocupado existente.

Quatro regressões Selenium novas (71 no total): duas abas com inclusão/renomeação/remoção pela UI, comparação atualizada, campos preservados e próxima gravação sem perda; fixtures externas inválida/corrigida/chave removida e outra chave preservada; falha de leitura injetada/retry; Web Lock real e estado ocupado. Leituras manuais são monitoradas para confirmar zero setItem/removeItem/clear. Simulações e mudanças de outra aba usam storage real; somente falha de leitura é injetada. Os 67 cenários anteriores permanecem ativos. Resultado/logs finais no PR #2/Actions.

Limites: leitura representa o instante do clique. Proteção de gravação existente continua exigindo nova tentativa se outra aba mudar depois. Sem garantia entre escritores que ignorem o protocolo, perfis/dispositivos ou Tray. Sem backend Java, serviços novos ou dados reais. Como testar: cd qa && npm install && npm test.

## Atualizar entradas de uma simulação salva
Botão Atualizar com cálculo atual substitui somente snapshot do registro após confirmação explícita, mantendo ID/nome/ordem/quantidade e todos os campos do rascunho. Exige modo igual e cálculo válido; entradas idênticas não gravam. Pode alterar formato/densidade ou proporção/total/unidade no mesmo modo. Funciona com dez registros, sem criar espaço por exclusão. Atualiza opções e limpa comparação antiga pelo render existente.

Aceitação: uso/revestimento e componentes restauram/recalculam os valores novos após refresh; outro registro e modo em edição preservados; cancelamento/modo diferente/valor inválido/entradas idênticas não gravam; quota permite retry sem perda; duas abas com Web Lock real recusam versão antiga e permitem retry explícito. Ação bloqueada no estado ocupado existente e usa persist sem protocolo novo. Quatro cenários novos, total 75; os 71 anteriores mantidos. Somente quota simulada; UI/diálogos/storage/lock reais no Chrome isolado. Não valida outros escritores, dispositivos, navegadores, file:// ou Tray. Sem backend Java/dependência/serviço novo ou dado real. Resultado/logs finais no PR #2/Actions.

## QA-CALC-002 — intermediários numéricos dos componentes
Reconfirmado: proporções equivalentes a 1:1 e 3:1 eram recusadas quando a soma/produto intermediário transbordava; produto muito pequeno também podia zerar antes da divisão. O cálculo agora reescala a proporção apenas nesse caminho, mantendo a aritmética anterior para resultados já válidos. B continua sendo total menos A e ambos devem ser positivos e finitos.

Aceitação: proporção 1e308:1e308 funciona nas três unidades; 3e307:1e307 com total 400 calcula 300/100 e pode salvar, comparar e restaurar; 1e-200:1e-200 com total 1e-200 permanece positivo internamente; divisão de 5e-324 igualmente continua recusada. Três cenários Selenium novos, 78 no total, sem alterar asserções anteriores. Não muda precisão de exibição, conversão de unidades, schema, armazenamento ou protocolos. Continua usando Number binário, sem garantia de precisão arbitrária. UI/storage reais em Chrome isolado; sem backend Java ou integração Tray.

## QA-CALC-003 — Densidade inválida substituída silenciosamente por 1,1
Reconfirmado em 18d7a62: snapshot de uso trocava NaN/zero/negativo por 1,1. Assim apagar ou invalidar a densidade mantinha uma massa calculada e permitia salvar/atualizar entradas com valor diferente do campo. Funções reais isoladas confirmaram três entradas inválidas aceitas com densidade 1,1.

Correção: snapshot conserva o valor informado para o validador positivo/finito existente. Densidade inválida mostra — e recusa salvar/atualizar sem alterar campos ou registros. O padrão inicial 1,1 do HTML permanece; valores positivos anteriormente aceitos e fórmulas não mudam. Ajuda e rótulo associado esclarecem o campo. Não acrescenta inferência física nem muda os limites HTML existentes.

Aceitação: zero nos seis formatos, negativo e campo vazio não calculam nem salvam; corrigir recupera. Registro anterior/rascunho preservados após recusa de salvar/atualizar; atualização válida persiste e restaura densidade 1,3 com resultado de referência. Componentes continuam independentes da densidade de uso. Três novos Selenium (81 no total), sem alterar asserções dos 78 anteriores; Backspace real para campo vazio, sem substituir handler. Servidor/fixture/dependências/armazenamento e protocolo de abas intactos. Sintaxe/diff e funções isoladas locais aprovados; resultado/logs integrais no PR #2/Actions.

Limites: não valida densidade física, outros navegadores ou integração Tray. Não há backend Java, migração, serviço/dependência nova ou dados reais. Formato salvo atual permanece version:1; registros anteriores válidos não são reescritos. Branch feat/simulacoes-salvas dependente do PR #1 aberto, fora da main, sem merge/force-push.

## QA-CALC-004 — Produto intermediário perde massa representável
Reconfirmado em c72b771: molde retangular com dimensões 1e103 resulta em volume infinito antes de dividir por 1000; dimensões 1e-200/1e-200/1e200 zeram o primeiro produto. Ambos retornavam null, apesar de massas finais representáveis. Correção mantém a aritmética direta quando positiva/finita e usa somente no caminho inválido fatores geométricos/da densidade/conversão balanceados entre menores e maiores, evitando intermediários desnecessários. Preserva fórmulas dos seis formatos, unidades, validações, precisão visual e armazenamento. Não usa logaritmos nem precisão arbitrária.

Três novos Selenium (84 no total, 81 anteriores intactos): seis formatos com intermediários grandes e referências independentes; salvar/comparar/restaurar massas grandes mantendo entradas/registros; produto pequeno representável e rejeição de resultado grande/pequeno fora do Number, com recuperação normal. Somente Code da massa mudou na aplicação; servidor/fixtures/suporte/dependências e protocolo de persistência intactos. Sintaxe/verificação isolada antes/depois/diff locais; conferir Actions/logs no PR #2 antes de declarar aprovado.

Limites: medidas extremas são vetores numéricos, não receitas físicas; Number binário e arredondamento visual existentes continuam. Outros navegadores/Tray e densidade física não validados. Sem backend Java existente, migração/serviço/dependência nova ou dado/credencial real. Mesma branch feat/simulacoes-salvas dependente do PR #1 aberto, fora da main, sem merge/force-push. Executar cd qa && npm install && npm test.

## Comparação explícita de componentes em g e kg
Entrega: seletor opcional de unidade comum somente para comparar componentes em massa. Padrão Manter unidades salvas conserva a regra anterior de exigir unidade igual. Selecionar g ou kg converte somente o total consultado (1 kg = 1.000 g) e recalcula A/B com as proporções e o helper existentes. Mostra unidades originais, unidade comum na legenda e valores na unidade escolhida. Modo uso permanece em kg, sem aplicar esse seletor. Não converte ml em massa nem assume densidade.

Aceitação: 300 g em 2:1 e 0,6 kg em 3:1 comparam como 300/600 g, A 200/450 g e B 100/150 g; em kg mostram os mesmos valores convertidos. Mudar unidade limpa a tabela antiga até comparar novamente. Padrão continua recusando g/kg misturados; ml misturado ou com conversão de massa selecionada é recusado, e retornar ao padrão permite comparar ml/ml. Conversão com resultado não representável é recusada sem tabela obsoleta; outra unidade permite recuperação. Mantém IDs/nomes/entradas/ordem, formulário e nome do rascunho; não grava Storage nem converte registros salvos.

Três Selenium novos, total 87, mantendo os 84 anteriores intactos. Referências independentes para totais/A/B, dados completos de armazenamento e campos antes/depois; grande/pequeno são vetores numéricos, não medidas físicas. Sintaxe e 27 comparações isoladas do helper real confirmam comportamento original preservado; casos de conversão e recusa verificados localmente. Resultado integral/logs devem ser conferidos no Actions/PR #2 antes de declarar aprovado.

Limites: conversão somente de massa g/kg para consulta, com Number e arredondamento visual existentes; sem ml/massa, precisão arbitrária, outros navegadores ou integração Tray. Sem backend Java existente, novo protocolo/schema, migração, serviço/dependência ou dado real. Mesma branch feat/simulacoes-salvas, base qa/test-automation e PR #1 aberto, fora da main e sem merge/force-push. Executar cd qa && npm install && npm test.

## Baixar a comparação exibida em TXT
A tabela comparativa agora oferece Baixar comparação (.txt) somente após uma comparação válida. Solicita comparacao-resina.txt UTF-8 com legenda, nomes literais, entradas e resultados formatados como na tabela, incluindo unidade original/comum quando escolhida. É consulta humana, não arquivo de importação; o JSON de cópia/importação continua separado. Não relê/grava Storage nem modifica formulário, lista ou tabela ao baixar.

Trocar seleção/unidade, atualizar lista ou invalidar a comparação limpa o texto exportável e desabilita a ação, evitando baixar a tabela anterior. A ação também bloqueia durante gravações. Falha de criação da URL mantém tabela/dados, informa erro e permite retry. A mensagem afirma download solicitado; a aplicação não garante conclusão do arquivo.

Três Selenium novos, 90 previstos, mantendo os 87 anteriores e suas asserções, suporte/servidor/fixtures/dependências. Arquivos são realmente baixados pelo Chrome no diretório isolado já existente e lidos integralmente pelo Node: uso com nomes literais/acento e rascunho preservado; componentes g/kg com resultados independentes nas duas unidades e invalidação; falha de URL/retry/atualização da lista. Storage/campos completos e zero operações de escrita são conferidos. Somente createObjectURL é injetado no negativo; sucesso não usa mock de download. Sintaxe e sonda da ação real verificadas; conferir Actions/logs antes de declarar aprovado.

Limites: TXT preserva formatação/arredondamento da comparação, não acrescenta precisão nem importa dados. UI/Storage/download reais no Chrome isolado, sem Tray/checkout, outros navegadores, file://, backend Java existente, serviços/dependências novos ou dados reais. Concorrência/protocolo de gravação e formato version:1/items permanecem. Mesma branch feat/simulacoes-salvas/PR #2 dependente do PR #1 aberto, fora da main e sem merge/force-push. Executar cd qa && npm install && npm test.

## QA-CALC-005 — Subtração apaga componente menor representável
Reconfirmado em 691cb30: proporção 1e16:1 com total 1e16 retorna null porque total menos A arredonda B para zero; a proporção inversa já calcula a parcela 1. O mesmo ocorre com B=1e-100 e total/A=1e300. São vetores numéricos, não proporções físicas recomendadas.

Correção somente quando B por subtração não é positivo/finito: calcula sua parcela com proporção reescalada; se a razão zera antes da multiplicação, tenta a ordem equivalente total/escala vezes B. Obtida parcela válida, recompõe A por diferença. Mantém integralmente o caminho anterior quando ambos já são válidos, as validações de entrada e a recusa de componentes realmente não representáveis.

Aceitação: dois Selenium novos, 92 previstos com os 90 anteriores intactos. Conferem ambas as orientações em g/ml/kg, parcela 1 com referências independentes, salvar/comparar/restaurar sem mudar entradas/registros, parcela muito pequena salva apesar do arredondamento visual e recusa de 5e-324 dividido igualmente. Sintaxe e funções reais isoladas verificadas; 272 resultados positivos da grade anterior permaneceram idênticos e 146 vetores antes recusados foram recuperados. Não altera precisão visual/percentual, fórmulas de uso, schema/protocolo de armazenamento, suporte/fixtures/dependências ou asserções anteriores. Resultado/logs integrais no Actions/PR #2 antes de declarar aprovado.

Limites: Number binário continua sujeito a arredondamento; porcentagem/quantidade muito pequena pode aparecer como 0,0 na precisão visual existente. Não é precisão arbitrária nem validação de proporção/densidade física. Sem backend Java, migração/serviço/dependência nova, dado real, integração Tray ou outros navegadores. Mesma branch feat/simulacoes-salvas, dependente do PR #1 aberto, fora da main e sem merge/force-push.

## Buscar simulações por nome e modo
A lista salva passa a oferecer busca por nome e filtro por uso/componentes, com interseção, contagem e limpeza que foca a busca. Comparação/opções/TXT continuam usando todos os registros, sem serem invalidados por uma projeção da lista. Busca ignora caixa, acentos compostos/decompostos e espaços nas bordas; nomes/dados permanecem literais. Sem correspondência informa estado próprio, distinto de armazenamento sem registros.

Ações continuam ligadas ao ID do registro. Renomear/remover/gravar/atualizar a lista reaplica os filtros atuais; as invalidações da comparação por alteração de dados continuam como antes. Filtros não são persistidos, não leem/gravam Storage por si e não mexem no cálculo ou nome do rascunho. Durante gravação/leitura de importação, os três controles ficam bloqueados e handlers recusam redesenhar, preservando o bloqueio das ações existentes.

Aceitação: três Selenium novos, 95 previstos, mantendo os 92 anteriores. Cobrem busca/mode/contagem/vazio/limpeza/foco, texto literal, comparação/TXT/opções e campos preservados; restauração/renomeação/refresh/remoção correta por ID na lista filtrada; Web Lock real mantendo controles bloqueados até a gravação confirmar, filtro e dados anteriores preservados. Conferem armazenamento completo e operações de escrita. Suporte/fixtures/servidor/dependências e asserções anteriores intactos. Sintaxe e sete verificações do render real com DOM mínimo aprovadas; conferir Actions/logs no PR #2 antes de declarar aprovado.

Limites: filtro somente de nome/modo na lista em memória, com até dez registros. Não cria sincronização automática com outra aba, novo protocolo/schema, índice/banco ou busca em resultados/medidas. Storage/lock/UI reais no Chrome isolado; sem Tray/checkout, outros navegadores, file://, backend Java existente, serviço/dependência ou dado real. Mesma branch feat/simulacoes-salvas, dependente do PR #1 aberto e fora da main, sem merge/force-push. Executar cd qa && npm install && npm test.

## Ordenar a lista de simulações por nome
A lista salva oferece Ordem salva (padrão) ou Nome (A–Z). Nome usa comparação pt-BR sem distinguir caixa/acentos, com números em ordem natural (2 antes de 10); nomes equivalentes mantêm sua ordem relativa salva. A ordenação atua sobre uma cópia da projeção filtrada, sem alterar registros, ordem persistida, opções/seleção/tabela de comparação ou TXT.

Combina com nome/modo; Limpar filtros conserva a ordem escolhida e foca a busca. Salvar/renomear/remover/atualizar lista reaplicam a ordenação atual; ações permanecem por ID. Recarregar volta à Ordem salva, sem gravar preferência. Durante gravação/importação, o seletor fica desabilitado e o handler não redesenha a lista.

Aceitação: três Selenium novos, 98 previstos com os 95 anteriores intactos. Cobrem ordem padrão/natural/acento, filtros/vazio/limpeza, comparação/TXT/rascunho e Storage íntegros; restauração/renomeação/refresh/remoção por ID; Web Lock real bloqueando seletor até confirmar e reaplicando projeção sem reordenar armazenamento. Suporte, fixtures, servidor, dependências e asserções anteriores intactos. Quatro casos do render real com DOM mínimo aprovados (ordem, equivalência, interseção/vazio e imutabilidade), além da sintaxe; conferir regressão integral/logs no Actions/PR #2 antes de declarar aprovado.

Limites: lista local de até dez registros; não cria timestamp, não ordena por resultado e não persiste preferência. Sem schema/protocolo/migração novos, sincronização automática, backend Java existente, Tray/checkout, outro navegador, serviço/dependência ou dados reais. UI/Storage/Web Lock/download reais no Chrome isolado; concorrência e protocolo de escrita preservados. Mesma branch feat/simulacoes-salvas dependente do PR #1 aberto, fora da main e sem merge/force-push. Executar cd qa && npm install && npm test.

## Inverter os lados da comparação
A ação Inverter simulações troca primeira/segunda e recalcula pelo comparador existente, incluindo tabela e TXT. Conserva unidade comum escolhida, filtros/ordem da lista, campos/nome do rascunho e todos os registros. Não restaura simulação nem lê/grava Storage. Dois cliques retornam à orientação original.

Seleção incompleta ou repetida mantém os seletores e apresenta a validação existente sem tabela/TXT antigos. Par de modos/unidades incompatíveis continua recusado pelo comparador, sem conversão ml/massa. Durante gravação/leitura de importação, botão e handler ficam bloqueados; retorno libera a ação sem reutilizar texto de comparação invalidado pela gravação.

Aceitação: três Selenium novos, 101 previstos mantendo os 98 anteriores intactos. Uso com nomes literais percorre teclado, inversão/retorno e dois TXT reais completos, preservando projeção/campos/Storage. Componentes g/kg verificam resultados numéricos independentes nas duas unidades comuns e recusas ml/repetido/incompleto sem exportação obsoleta. Web Lock real mantém seletores/tabela antes da confirmação, recusa click despachado durante espera e permite inversão após salvar. Suporte, fixtures, dependências, fórmulas, schema/protocolo e asserções anteriores intactos; conferir regressão integral e logs no Actions/PR #2.

Limites: projeção local de registros carregados, até dez simulações; sem sincronização automática, precisão arbitrária, integração Tray/checkout, backend Java existente ou outros navegadores. Storage/Web Lock/UI/download reais em Chrome isolado; consulta não muda o protocolo de escrita nem resolve novos conflitos entre abas. Sem dado real, migração ou serviço/dependência nova. Mesma branch feat/simulacoes-salvas, dependente do PR #1 aberto e fora da main, sem merge/force-push. Executar cd qa && npm install && npm test.
