############################################################
# THING-DIRECTORY — Dockerfile
# Serviço WoT para registo e descoberta de Thing Descriptions
############################################################

# Imagem oficial do Node.js (versão LTS)
FROM node:20-alpine

# Diretório de trabalho dentro do container
WORKDIR /app

############################################################
# Instalar dependências
############################################################

# Copiar apenas package.json para instalar dependências
COPY package.json .

# Instalar dependências (express, cors)
RUN npm install --production

############################################################
# Copiar código-fonte do Thing Directory
############################################################
COPY directory.js .
COPY README.md .

############################################################
# Expor porta do serviço
############################################################
EXPOSE 8080

############################################################
# Comando para iniciar o servidor Thing Directory
############################################################
CMD ["node", "directory.js"]
