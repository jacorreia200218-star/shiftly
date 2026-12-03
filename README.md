# Shiftly — Nurse Planner

## 👉 [ABRIR A APP SHIFTLY](https://jacorreia200218-star.github.io/shiftly/)

*(no iPhone: abrir no Safari › Partilhar › Adicionar ao ecrã principal)*

Aplicação iOS (React Native + Expo) para organizar turnos, contar horas e estimar o salário mensal. Funciona sem internet; todos os dados ficam no iPhone (SQLite).

## Usar no iPhone sem computador (versão web)

A cada envio para `main`, o GitHub publica automaticamente a versão web em
**https://jacorreia200218-star.github.io/shiftly/**

1. Abrir o link no **Safari** do iPhone.
2. Tocar em **Partilhar › Adicionar ao ecrã principal**.
3. Abrir o Shiftly a partir do ícone (ecrã inteiro, como uma app).

Notas da versão web: os dados ficam guardados no Safari deste iPhone (não no SQLite);
não há notificações; o PDF é gerado pela janela de impressão. Faça um backup JSON de vez em quando
(Definições › Backup e exportação).

## Experimentar a app nativa no iPhone

**Opção rápida — Expo Go (sem conta Apple):**

1. Instalar a app **Expo Go** no iPhone (App Store), versão compatível com o SDK 58.
2. No computador, dentro desta pasta:
   ```bash
   npm install
   npx expo start
   ```
3. Ler o código QR com a câmara do iPhone (mesma rede Wi‑Fi).

**Instalação permanente — EAS Build (precisa de conta Apple Developer):**

```bash
npx eas-cli@latest login
npx eas-cli@latest build --platform ios --profile preview      # instalação interna (registar o iPhone)
npx eas-cli@latest build --platform ios --profile production   # para TestFlight
npx eas-cli@latest submit --platform ios
```

Antes, altere `ios.bundleIdentifier` em `app.json` (`pt.shiftly.app` é um valor provisório).

## Comandos

```bash
npm test             # testes unitários (motor de cálculo, estado, exportação, notificações)
npm run typecheck    # TypeScript
npm run lint         # ESLint
npx expo start --web # pré-visualização no browser (usa localStorage em vez de SQLite)
```

## Arquitetura

```
src/
  domain/      Lógica de negócio pura (sem React): tipos, datas, horas, salário,
               feriados, alertas, exportação, plano de notificações. 100 % testada.
  data/        Persistência: interface Repository + SQLite (iOS) / localStorage (web).
  state/       Zustand: estado da app, ações (com desfazer) e hooks de resumo.
  services/    Integrações nativas: ficheiros/partilha/PDF, notificações locais.
  features/    Componentes por funcionalidade (calendário, turnos, definições).
  ui/          Design system: tema claro/escuro, componentes, gráficos, toast.
  app/         Ecrãs (Expo Router): separadores, folha do dia, editor, definições.
```

Princípios:

- **Resumos nunca são guardados.** Horas e rendimentos são sempre recalculados a partir dos turnos e das regras atuais.
- **Dinheiro em cêntimos inteiros**, percentagens em centésimas de ponto (25 % = 2500), arredondamento explícito.
- **Nenhuma regra salarial assumida.** Suplementos começam desativados com valor 0; não há taxas de IRS/SS. O líquido só aparece se a utilizadora configurar descontos.
- **Dia sem registo ≠ folga.** Folga só existe se for registada.
- **Preparado para sincronização:** ids estáveis, `updatedAt` em tudo, eliminação lógica (`deleted_at`) dos turnos, e persistência atrás de uma interface `Repository`.

### Regras de cálculo (documentadas no código)

- Um turno pertence ao dia em que começa; períodos com fim ≤ início terminam no dia seguinte.
- Turnos com vários períodos: períodos sobrepostos são cortados (nenhum minuto conta duas vezes); o turno conta como 1.
- Pausas não contam como horas. Em janelas horárias (noite, fim de semana, feriado) a pausa é distribuída proporcionalmente.
- Suplementos por hora são avaliados minuto a minuto; os não acumuláveis aplicam apenas o de maior valor em cada minuto. Suplementos por turno aplicam-se uma vez por turno.
- Valor/hora no modelo mensal: manual, ou derivado `(base × 12) ÷ (52 × horas semanais)`.
- Horas extra (opcional): horas acima da referência mensal (dias úteis, média semanal ou valor fixo).
- Feriados nacionais calculados automaticamente (incl. Páscoa, Sexta-feira Santa, Corpo de Deus); Carnaval e feriados municipais configuráveis.
