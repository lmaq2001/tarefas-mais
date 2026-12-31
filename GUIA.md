# Tarefas+ web: como colocar no ar

## 1. Publicar a página
1. O código fica em um repositório do GitHub. No plano gratuito, ele precisa ser público para o GitHub Pages funcionar. Ele não contém tarefas, senhas nem e-mail.
2. No repositório: Settings > Pages > Deploy from a branch > `main` e `/ (root)` > Save.
3. O endereço fica no formato `https://SEU-USUARIO.github.io/NOME-DO-REPOSITORIO/`.

## 2. Registrar o app no Google (uma vez só)
1. Abra https://console.cloud.google.com/ com a sua conta e crie um projeto chamado `Tarefas Mais`.
2. Em "APIs e serviços", procure "Google Drive API" e ative.
3. Abra https://console.cloud.google.com/auth/branding e preencha o nome do app e o e-mail de suporte.
4. Em "Data Access", adicione só a permissão `https://www.googleapis.com/auth/drive.file`.
5. Em "Clients", crie um cliente do tipo "Web application". Em "Authorized JavaScript origins", coloque só `https://SEU-USUARIO.github.io`, sem barra no final e sem o nome do repositório.
6. Copie o "Client ID", que termina em `.apps.googleusercontent.com`. Ele não é uma senha. O "Client secret" não é usado: não copie nem envie a ninguém.
7. Em "Audience", para testar, adicione o seu e-mail como usuário de teste. Em modo de teste, a autorização vence a cada 7 dias. Para uso contínuo, mude para produção.

## 3. Ligar o Google
Cole o Client ID entre as aspas de `CLIENTE_GOOGLE`, no arquivo `js/configuracoes.js`.

## 4. Conferir
1. Entre pelo computador, crie um perfil e uma tarefa.
2. Entre pelo celular com a mesma conta e veja se a tarefa aparece.
3. No celular, use "Adicionar à tela inicial" para abrir como aplicativo.

O acesso do Google dura cerca de uma hora. Depois disso, o app continua salvando no aparelho e pede um toque para sincronizar de novo.

Ao mudar qualquer arquivo, troque também o nome da `CAIXA` em `sw.js`.
