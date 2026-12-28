# Imagem base
FROM node:20-alpine

# Diretório de trabalho
WORKDIR /usr/src/app

# Copiar package.json e package-lock.json (se existir)
COPY package*.json ./

# Instalar dependências
RUN npm install --only=production

# Copiar código do producer
COPY . .

# Porta exposta pelo producer
EXPOSE 3001

# Variáveis de ambiente (opcional)
ENV PRODUCER_PORT=3001

# Comando de arranque
CMD ["node", "producer.js"]


