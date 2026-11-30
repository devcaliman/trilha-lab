# Pendências do Trilha Lab

## Feito nesta versão
- [x] Professor só lê dados dos próprios projetos (RLS); "Outras turmas" mostra só um resumo, por função segura.
- [x] Códigos de professor com validade, limite de usos e revogação pelo gestor.
- [x] Lista de projetos por professor, paginada (20 por página); consultas pequenas (máx. ~3 KB).
- [x] Pontuação: uma participação e um destaque por aluno por projeto, anulação com motivo, trava contra duas requisições simultâneas.
- [x] Tela do gestor (visão geral, CSV, códigos).
- [x] Notificações dentro do site (sino), recuperação de senha, aceite dos termos, proteção simples contra robôs no cadastro.
- [x] Limite de upload (25 MB e tipos permitidos), no site e no bucket.
- [x] Editar turma (renomear), remover aluno, cancelar e reativar projeto.
- [x] Índices nas colunas usadas pelas regras de acesso.
- [x] Script para baixar as imagens do Senac para o projeto.

## Antes de qualquer uso real
- [ ] Rodar `database/atualizacao.sql` num Supabase de teste e executar o fluxo completo com contas reais (o SQL ainda não foi executado de verdade).
- [ ] Rodar o teste de carga (`testes/`) com dados parecidos com o uso real.
- [ ] Revisão do jurídico no `site/termos.html` (prazo de retenção, encarregado de dados).
- [ ] Autorização de uso da marca e dos banners do Senac; depois rodar `ferramentas/baixar-imagens.mjs`.
- [ ] Em produção: confirmação de e-mail ligada e CAPTCHA no Supabase.

## Em seguida
- [ ] Avisos por e-mail (hoje as notificações aparecem só dentro do site).
- [ ] Editar título e descrição do projeto; trocar integrantes do grupo; reabrir etapa validada.
- [ ] Relatórios por curso e período; histórico de status para o gestor.
- [ ] Ranking opcional por turma e mais emblemas (se o cliente quiser mais gamificação).
- [ ] Confirmar com o cliente o bônus de destaque (3 pontos) e as regras de nível e emblemas.

## Operação
- [ ] Ambientes de teste e produção separados, backup automático e monitoramento de erros.
- [ ] Plano do Supabase que não pause por inatividade.
- [ ] Testes automatizados no repositório e revisão de acessibilidade com leitor de tela.
