# Calculadora de Resina

Calculadora web que ajuda o cliente de uma loja online de resinas a saber **quanto produto comprar** antes de fechar o pedido.

Desenvolvi a calculadora para o e-commerce de uma indústria de resinas de Porto Alegre. Ela roda sozinha (abrindo o `calc.html`) ou embutida no tema da loja na plataforma **Tray**, sem depender de nenhuma biblioteca.

## O que ela calcula

### 1. Uso de resina

O cliente escolhe o formato da peça, informa as medidas em centímetros e recebe a quantidade de resina em **kg**.

| Formato | Medidas | Volume (cm³) |
| --- | --- | --- |
| Moldagem retangular | comprimento, largura, profundidade | C × L × P |
| Moldagem circular | diâmetro, altura | π × (d/2)² × h |
| Revestimento retangular | comprimento, largura, espessura (mm) | C × L × (e/10) |
| Revestimento circular | diâmetro, espessura (mm) | π × (d/2)² × (e/10) |
| Esfera | diâmetro | 4/3 × π × (d/2)³ |
| Meia esfera | diâmetro | 2/3 × π × (d/2)³ |

**Peso (kg) = volume (cm³) × densidade (g/cm³) ÷ 1000.** A densidade padrão é 1,1 g/cm³ e o cliente pode alterar.

### 2. Componentes A : B

Resinas epóxi são misturadas em proporção (por exemplo, 2:1). O cliente informa a proporção e a quantidade total, e a calculadora mostra quanto usar de cada componente, em gramas ou quilos, com barras de porcentagem. O componente B é calculado como `total − A`, para a soma fechar exata.

## Salvar, restaurar e comparar simulações
Preencha um cálculo válido e use **Salvar simulação atual**. O nome é opcional. A lista guarda até dez simulações no armazenamento local do navegador, incluindo formato/medidas/densidade ou proporção/quantidade/unidade. **Restaurar** preenche os campos do modo salvo e recalcula; **Renomear** muda somente o nome salvo (1 a 60 caracteres), sem duplicar o registro nem alterar os campos atuais; **Remover** exige confirmação. Em **Comparar simulações**, escolha dois registros diferentes do mesmo modo para ver entradas e resultados lado a lado. Por padrão, componentes exigem a mesma unidade. Escolher uma unidade comum em g ou kg converte somente a tabela (1 kg = 1.000 g), mostrando também as unidades originais. ml não é convertido em massa. Comparar não altera os campos atuais nem os registros salvos. Após uma comparação válida, **Baixar comparação (.txt)** solicita uma cópia legível dos nomes, entradas, resultados e unidades exibidos. Mudar seleção/unidade ou atualizar a lista exige comparar novamente antes de baixar. O TXT é para consulta humana; use a cópia JSON para importar simulações.

**Atualizar com cálculo atual**, em cada registro, substitui suas entradas após confirmação, mantendo nome, ID e posição na lista, inclusive quando há dez simulações. Exige cálculo válido do mesmo modo (uso ou componentes). Mantém os campos e o nome do rascunho; permite revisar medidas ou proporção/unidade sem remover e salvar novamente. Entradas idênticas não gravam. Usa a mesma proteção contra conflito entre abas e falha de escrita.

**Atualizar lista salva** relê os registros deste navegador sem perder os campos ou o nome do cálculo em andamento. Use para buscar mudanças de outra aba; atualiza as opções e limpa a comparação anterior. A consulta não grava nem cria registros.

Ao gravar por uma aba desatualizada, a lista mais recente é recarregada e uma nova tentativa é solicitada, preservando o formulário. Abas com suporte a bloqueio compartilham a fila de gravação; sem esse suporte, use uma única aba para salvar. Isso não protege contra alterações feitas por outros códigos que não seguem esse protocolo.

**Baixar cópia local** solicita um arquivo com o conteúdo armazenado, inclusive se estiver inválido. Não corrige o arquivo. Quando a lista está inválida, **Reiniciar lista salva** permite começar vazia após confirmação; baixe a cópia antes. A ação mantém os campos atuais e as demais chaves do navegador, e recusa apagar se outra aba já tiver alterado os dados.

**Importar cópia** lê um arquivo JSON local de até 128 KiB e adiciona simulações após confirmação. Use uma cópia válida baixada pela calculadora. Mantém registros atuais e campos; ignora IDs já presentes com as mesmas entradas/nome. Conflitos de ID, conteúdo inválido e total acima de dez recusam a cópia inteira, sem descartar registros para abrir espaço. Resultados são recalculados a partir das entradas, sem confiar em resultados do arquivo. Lista atual inválida precisa ser conferida e reiniciada explicitamente antes de importar. Não envia o arquivo para servidor.

Não há conta, servidor ou sincronização entre dispositivos. Os registros pertencem à origem da página: use o mesmo endereço/navegador para reabrir a lista. Em páginas abertas como arquivo local, acesso ao armazenamento pode variar por navegador. Limpar dados do site pode apagar a lista. Erros de armazenamento são informados sem apagar simulações antigas; o cálculo continua disponível. Não valida integração com a Tray ou checkout.

## Estrutura

| Arquivo | Conteúdo |
| --- | --- |
| `calc.html` | Página da calculadora (versão standalone) |
| `calc.css` | Estilos da calculadora |
| `calc.js` | Lógica dos dois modos de cálculo |
| `header.html` | Cabeçalho personalizado do tema da loja (Twig/Tray) |
| `style.css`, `Novostyle.css` | Ajustes visuais do tema da loja |
| `Layout_site.zip` | Backup do layout do tema |

## Como usar

**Standalone:** baixe o repositório e abra o `calc.html` no navegador.

**Na loja Tray:**

1. Cole o HTML da calculadora numa página da loja.
2. Cole o conteúdo de `calc.css` nos estilos do tema.
3. Cole o conteúdo de `calc.js` entre `<script>...</script>` em **Editor HTML (Desenvolvedor) → No final do body**.

O script espera a calculadora aparecer na página antes de ligar os eventos, porque na Tray parte do conteúdo carrega via AJAX.

## Decisões técnicas

- **JavaScript puro**, sem frameworks: o tema da loja já carrega muita coisa, então a calculadora não adiciona nenhuma dependência.
- **Cálculo em tempo real**: o resultado atualiza enquanto o cliente digita.
- **Abas e formatos feitos com radio buttons + CSS**: a troca de modo funciona mesmo antes do JavaScript carregar.
- **Números no padrão brasileiro** (`toLocaleString('pt-BR')`).

## Tecnologias

HTML · CSS · JavaScript · Twig (tema Tray)

## Autor

**Eduardo Consul** · [LinkedIn](https://www.linkedin.com/in/eduardo-consul/) · [GitHub](https://github.com/Dudu02170)

A divisão dos componentes aceita proporções equivalentes com valores muito grandes ou pequenos quando as quantidades finais são representáveis. Mantém a precisão visual existente e recusa componentes nulos, não positivos ou não finitos; os cálculos usam a precisão numérica do navegador.

O campo de densidade inicia em 1,1 g/ml. Para calcular, salvar ou atualizar uma simulação de uso, informe densidade positiva e finita; vazio, zero ou negativo deixam o resultado sem massa e preservam os registros anteriores. O modo de componentes não depende desse campo.

No uso de resina, o cálculo também evita perder massas representáveis quando um produto intermediário estoura ou zera. Mantém o cálculo anterior quando válido e a precisão visual de três casas; usa Number do navegador, sem precisão arbitrária nem validação de viabilidade física das medidas.

Quando a diferença entre total e componente A arredonda o componente B para zero, o cálculo tenta recuperar a parcela representável pela proporção. As quantidades e porcentagens mantêm a precisão visual existente; parcelas muito pequenas podem aparecer arredondadas como zero. Os casos extremos da regressão são verificações numéricas, sem recomendar proporções de mistura físicas.

**Buscar simulações:** filtre a lista pelo nome (ignora caixa, acentos e espaços nas bordas) e pelo modo uso/componentes. A contagem mostra quantos registros estão visíveis; Limpar filtros restaura a lista. A busca não altera registros, campos atuais ou a comparação/TXT já exibidos, que continuam usando todos os registros salvos. Os filtros permanecem ao atualizar a lista ou gravar, mas não são salvos após recarga. Durante gravações ficam bloqueados.

A lista salva pode ser exibida em **Ordem salva** ou por **Nome (A–Z)**, com números em ordem natural. A ordenação combina com os filtros e não altera o armazenamento ou a comparação. Limpar filtros mantém a ordem selecionada; recarregar volta ao padrão. Renomear ou salvar reaplica a ordenação somente na lista visível.

Em Comparar simulações, **Inverter simulações** troca os dois lados e recalcula tabela/TXT sem alterar registros ou campos atuais. A unidade comum escolhida permanece; as mesmas validações de modo/unidade continuam valendo. A ação fica bloqueada durante gravações/importações.

**Duplicar simulação:** cria uma cópia das entradas salvas com novo nome/ID, sem restaurar ou alterar o cálculo atual. O original é mantido. A cópia ocupa uma das dez posições e segue os mesmos filtros, ordenação e cuidados de gravação das outras ações. Não copia resultados prontos: os valores continuam calculados a partir das entradas.

**Baixar JSON**, em cada simulação, solicita uma cópia somente daquele registro da lista carregada, compatível com **Importar cópia**. Preserva ID, nome e entradas salvas, sem incluir outras simulações ou alterar cálculo/comparação. A ação não relê Storage; use **Atualizar lista salva** para buscar alterações de outra aba antes de copiar. **Baixar cópia local** continua exportando o conteúdo completo armazenado, inclusive inválido.

**Comparar primeira com cálculo atual:** selecione uma simulação salva na primeira lista e compare com os campos atuais sem salvar o rascunho. A segunda coluna e o TXT mostram **Cálculo atual (não salvo)**. Alterar entradas, formato ou modo limpa essa comparação; comparar duas salvas continua independente do rascunho. Valem as mesmas regras de modo/unidades e conversão g/kg. Inverter fica disponível ao comparar duas salvas. Nenhum registro ou campo é alterado pela consulta.

Marque **Mostrar diferenças (segunda − primeira)** para incluir na tela e no TXT a diferença de quantidade entre os lados. Componentes mostram total/A/B na unidade validada; uso mostra kg. Inverter troca os sinais. A opção inicia desligada e não altera os registros ou campos; mudar exige comparar novamente. Diferenças seguem a precisão visual da tabela: zero arredondado não significa entradas iguais. ml não é convertido em massa.


**Variação percentual (14/12/2026):** a opção “Mostrar variação percentual em relação à primeira” acrescenta quantidade (uso) ou total/A/B (componentes) na tela e no TXT: ((segunda − primeira) ÷ primeira) × 100, com duas casas decimais. Começa desligada, preservando a saída anterior. Inverter recalcula a base: dobrar dá +100%; voltar à metade dá −50%. Mudar a opção exige comparar novamente. Usa quantidades recalculadas na unidade validada; não converte ml em massa. Zero arredondado não significa entradas iguais e percentuais não representáveis são identificados. Não altera registros ou campos.


### Limpar comparação
Use Limpar comparação para retirar as duas seleções, a tabela e o TXT preparado. O foco volta à primeira simulação; unidade comum, opções de diferenças/percentuais, filtros, registros salvos e cálculo atual são preservados. A ação fica indisponível durante gravação ou leitura de importação.


**Ordenar por quantidade de resina:** escolha menor ou maior quantidade para classificar simulações de uso pelos kg recalculados das entradas salvas. Componentes A:B ficam no fim na ordem salva, sem conversão de unidades. Combina os filtros e o JSON da lista visível; não altera registros, comparação ou rascunho. Empates mantêm a ordem salva. Limpar filtros mantém a ordenação; recarregar retorna ao padrão.
