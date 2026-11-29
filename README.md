# Sistema de Restaurante - Microsserviços de Estoque e Mesas

Autor: Ian Alves | Linguagem: JavaScript (Node.js + Express) | Banco: PostgreSQL (um por serviço)

## Estrutura
- `estoque-service/` - Serviço 3: Gerenciamento de Estoque (porta 3001)
- `mesas-service/` - Serviço 4: Gerenciamento de Mesas (porta 3002)
- `frontend/index.html` - página única que acessa os dois serviços

## Rodar localmente
1. Crie dois bancos no PostgreSQL: `estoque_db` e `mesas_db`.
2. Em cada serviço: copie `.env.example` para `.env` e ajuste `DATABASE_URL`.
3. `npm install` e depois `npm start` (as tabelas são criadas automaticamente).
4. Abra `frontend/index.html` no navegador.

## Rotas - Estoque
| Método | Rota | Finalidade |
|---|---|---|
| POST | /estoque | Cadastrar item |
| GET | /estoque | Listar itens |
| GET | /estoque/baixo | Listar itens com estoque baixo |
| GET | /estoque/:id | Consultar quantidade disponível |
| GET | /estoque/:id/disponibilidade?quantidade=N | Verificar disponibilidade de ingrediente |
| PUT | /estoque/:id | Atualizar informações do item |
| PATCH | /estoque/:id/adicionar | Adicionar quantidade (body: `{"quantidade": 5}`) |
| PATCH | /estoque/:id/remover | Remover quantidade (recusa se insuficiente) |

## Rotas - Mesas
| Método | Rota | Finalidade |
|---|---|---|
| POST | /mesas | Cadastrar mesa |
| GET | /mesas | Listar todas |
| GET | /mesas/disponiveis | Consultar disponibilidade |
| GET | /mesas/:numero | Consultar mesa por número |
| PUT | /mesas/:id | Atualizar informações |
| PATCH | /mesas/:id/status | Alterar status (livre, ocupada, reservada) |
| DELETE | /mesas/:id | Excluir mesa |

## Deploy (Render)
1. Suba o projeto para o GitHub (pelo Git/VSCode, não pela interface web).
2. No Render, crie 2 bancos PostgreSQL e 2 Web Services (um para cada pasta, usando "Root Directory").
3. Build Command: `npm install` | Start Command: `npm start`.
4. Em cada Web Service, defina a variável `DATABASE_URL` com a URL interna do banco correspondente.
5. Troque `ESTOQUE_URL` e `MESAS_URL` no `frontend/index.html` pelas URLs públicas e publique o frontend (Render Static Site ou GitHub Pages).
