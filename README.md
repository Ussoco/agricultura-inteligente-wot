# 🌱 Agricultura Inteligente – Web das Coisas (W3C WoT)
Sistema completo de monitorização agrícola e irrigação automática baseado em **ESP32**, **MQTT**, **HTTP/REST**, **Thing Descriptions (TD)** e **Dashboard Web**, desenvolvido no âmbito da UC *Web das Coisas – IPBeja 2025/2026*.

---

## 📌 1. Objetivo do Sistema
O sistema implementa um protótipo funcional de **Agricultura Inteligente**, capaz de:

- Monitorizar **temperatura do ar**, **humidade do ar**, **humidade do solo**, **chuva** e **presença**.
- Controlar automaticamente e manualmente uma **bomba de irrigação**.
- Enviar dados para um **backend WoT** via HTTP (Cloudflare Tunnel).
- Publicar eventos e alarmes via **MQTT**.
- Expor uma **Thing Description (TD)** conforme o W3C WoT.
- Apresentar dados em tempo real num **Dashboard Web**.
- Guardar histórico em **SQLite**.
- Permitir controlo remoto via **API REST**.

---

## 📌 2. Arquitetura Geral

### 🔧 Arquitetura Física
