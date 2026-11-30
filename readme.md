# Trilha Lab

Plataforma de acompanhamento e gamificação dos Projetos Integradores do Senac. Site em HTML, CSS e JavaScript (sem build), ligado ao seu banco no Supabase.

## Estrutura
```
Trilha Lab/
├── site/                  o que vai para a web (publique só esta pasta)
├── database/
│   ├── atualizacao.sql    o que acrescentar ao seu banco (rodar uma vez; pode repetir)
│   └── limpar-contas.sql  opcional: apaga contas e dados de teste
├── ferramentas/
│   └── baixar-imagens.mjs baixa logos e banners do Senac para dentro do site
├── testes/
│   └── teste-carga.mjs    teste de carga (leia testes/LEIA-ME.md)
└── PENDENCIAS.md          o que ainda falta, por prioridade
```

## Como funciona
1. O **gestor** gera códigos de professor (com validade e limite de usos).
2. O **professor** cria turmas (curso, ano, período e alunos) e projetos para grupos. O banco gera as 4 etapas: diagnóstico, planejamento, desenvolvimento e apresentação final.
3. Os **alunos** do grupo enviam entregas (arquivo, link ou texto) na etapa aberta e mandam a etapa para validação.
4. O professor abre as entregas, dá a nota e valida (libera a próxima etapa) ou pede ajustes. Com as 4 etapas validadas, o projeto fica concluído.
5. O professor lança pontos por aluno: participação +1 a +2, destaque +3 (até 5 por projeto), penalização −1 a −5, sempre com justificativa. Cada aluno recebe no máximo uma participação e um destaque por projeto; para corrigir, o professor **anula** o lançamento (com motivo) e lança de novo.
6. Nível a cada 15 pontos (mínimo 1). Estrela Dourada: 3 projetos concluídos. Troféu de Destaque: destaque em 2 projetos. Subir de nível ou ganhar emblema abre uma comemoração.
7. Todos recebem notificações (sino no topo): etapa enviada, etapa validada, ajustes pedidos e pontos.

## Telas
- **Login e cadastro:** conta de aluno ou de professor (com código), recuperação de senha, termos de uso e privacidade.
- **Aluno:** nível com anel animado, emblemas, trilha de etapas por projeto, entregas, histórico de pontos.
- **Professor:** projetos recentes (paginados, só os dele), outras turmas (somente resumo), minhas turmas, anulação de pontos, cancelamento de projeto.
- **Gestor:** visão geral de turmas e projetos (exporta CSV) e gestão dos códigos de professor.
- Tema claro e escuro, animações que respeitam a opção "reduzir movimento" do sistema.

## Como colocar para funcionar
1. **Supabase > SQL Editor:** cole o `database/atualizacao.sql` e rode. Ele não apaga nem recria suas tabelas. Cria a tabela `pontuacoes`, os códigos de professor, as funções, as regras de acesso (RLS), os índices e o bucket privado `entregas`. **Atenção:** ele também troca a política `perfis_select`, que deixava qualquer professor ler todos os perfis.
2. **Authentication > Providers > Email:** para testar sem confirmar e-mail, desative "Confirm email". Em produção, mantenha ligado e configure um CAPTCHA em Authentication > Attack Protection.
3. **Authentication > URL Configuration:** coloque o endereço do site em Site URL e em Redirect URLs (necessário para o link de recuperação de senha).
4. **Gestor:** cadastre-se pelo site como aluno e rode no SQL Editor:
   `update public.perfis set tipo_usuario = 'gestor' where email = 'gestor@exemplo.com';`
   Entre de novo: você cai no painel do gestor e gera os códigos.
5. **VS Code:** abra a pasta `site`, instale a extensão Live Server e abra o `login.html` com "Open with Live Server".
6. **Teste:** cadastre um aluno e um professor (código provisório `0`, válido por 30 dias e 50 usos; o gestor pode revogar). Como professor, crie a turma com o e-mail do aluno e depois um projeto.

## Publicar na web
Publique **somente a pasta `site`** (Netlify: app.netlify.com/drop, Vercel ou GitHub Pages).

## Imagens do Senac
Logos e banners vêm do es.senac.br. Para o site não depender deles (recomendado), rode uma vez `node ferramentas/baixar-imagens.mjs`: ele baixa tudo para `site/img/` e troca os endereços. Use as imagens com a autorização de marca do Senac.

## Problemas comuns
- **Conta de professor criada como aluno:** o banco ainda não recebeu o `atualizacao.sql`. Rode-o e crie a conta de novo.
- **"Sem permissão para esta ação":** o `atualizacao.sql` não foi executado ou falhou. Rode-o e leia a mensagem de erro.
- **Cadastro de professor dá erro estranho:** o trigger `perfis_proteger_campos` do seu banco pode barrar a gravação do tipo. Me mande a mensagem.
- **Link de recuperação de senha não chega ou não abre:** confira o Site URL e os Redirect URLs (passo 3) e o envio de e-mail do Supabase.

## Segurança
- Nunca coloque no site a senha do banco nem a chave `secret`. A chave `sb_publishable_...` do `config.js` pode ficar no navegador.
- As permissões são garantidas pelo banco (RLS), não só pela tela: cada professor só lê os projetos, entregas, arquivos, notas e pontos dos próprios projetos; cada aluno, os do seu grupo.
- Os termos de uso (`site/termos.html`) são um modelo e precisam de revisão do jurídico antes da publicação.
