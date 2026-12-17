# 🔐 OakFido2

**Transforme uma placa Waveshare RP2040-Zero em uma chave de segurança FIDO2 / Passkeys, autenticador 2FA (OATH TOTP), 4 Slots OTP, painel WebUSB embutido na própria placa e extensão para Brave/Chrome — 100% open-source e sem aplicativos pagos.**

![Home](docs/images/home.png)

---

## ✨ Recursos Principais

- 🛡️ **FIDO2 / WebAuthn / U2F:** compatível nativamente com Windows, Linux, macOS, GitHub, Microsoft, Discord, `webauthn.io` e Passkeys.
- 💾 **Painel WebUSB Embutido na Placa (`OAKFIDO2`):** ao plugar a placa, um mini pendrive virtual somente leitura (`128 KB`) traz uma raiz limpa com apenas o **`OAKCONF.EXE`** e a pasta **`APP\`** (sem Python, sem internet e sem janela preta de terminal).
- 🎨 **LED RGB WS2812 Customizável em Tempo Real:** já vem de fábrica em **Pulso Roxo (`1000 ms`)**, e você pode ajustar cores de **Repouso**, **Leitura** e **Aceite**, velocidade e **5 tipos de dimmer** (*Respiração Suave*, *Pulso*, *Linear*, *Piscar Seco*, *Fixo*) ou usar perfis rápidos (*Padrão Oak*, *Noturno/Furtivo*, *Alto Contraste*).
- 🔢 **Autenticador 2FA (OATH TOTP/HOTP) no Hardware:** armazene seus segredos 2FA na flash da placa com **importação `.2fas`**, **parser `otpauth://`**, barra regressiva de 30s, busca e **ícones reais das marcas** 100% offline.
- 🧩 **Extensão para Brave / Chrome (`OakFido2 Autofill`):** já vai empacotada dentro da pasta `APP\` do pendrive da placa (`APP\INSTEXT.CMD` + `APP\EXT.ZIP`) para detectar o site aberto, preencher códigos 2FA e logins com 1 clique (`Ctrl + Shift + O`), enviar **Auto-Enter** automático e exibir nomes completos das contas.
- 🔒 **Cofre Portátil Gravável na Flash (`VAULT.ENC` + Flash):** criptografe suas senhas em **AES-256-GCM (PBKDF2 310.000 iterações)**. Ao conectar o OakFido2 via USB, o cofre **abre automaticamente** (igual ao 2FA) e permite **salvar novas senhas direto na Flash da placa** (`+ Nova` com gerador de senhas).
- 🔑 **4 Slots OTP:** configure *Challenge-Response HMAC-SHA1* ou *Senhas Estáticas* (com alerta do limite de 16 bytes).

---

## 📸 Capturas de Tela

### Configuração de LED, Dimmer & Hardware
![Configuration](docs/images/config-led.png)

### Contas 2FA (OATH) com Ícones Reais & Timer 30s
![Accounts 2FA](docs/images/accounts-2fa.png)

### Extensão Brave / Chrome (`Ctrl + Shift + O`) — Auto-Enter & Cofre na Flash
![Extension Popup](docs/images/extension-popup.png)

---

## 🚀 Instalação Simples (Sem Compilar Nada)

1. **Baixe o firmware pronto** na aba [**Releases**](../../releases/latest): arquivo **`OakFido2-RP2040-Zero.uf2`**.
2. **Coloque sua RP2040-Zero em modo bootloader:**
   - Segure o botão **`BOOT`** na placa enquanto conecta o cabo USB-C no PC (ou segure `BOOT`, dê um toque em `RESET` e solte `BOOT`).
   - Uma unidade chamada **`RPI-RP2`** vai aparecer no computador.
3. **Grave o firmware:**
   - Copie/arraste o arquivo **`OakFido2-RP2040-Zero.uf2`** para dentro de **`RPI-RP2`**.
   - A placa reinicia sozinha em ~3 segundos e já aparece como chave FIDO2 + unidade **`OAKFIDO2`**!

*(100% reversível: a qualquer momento você pode segurar `BOOT` + `RESET` e gravar o `flash_nuke.uf2` ou qualquer outro firmware.)*

---

## 💻 Como Usar Direto da Placa

### 1. Abrir o Painel de Configuração (`OAKCONF.EXE`)
1. Abra a unidade **`OAKFIDO2`** no Windows Explorer (você verá apenas `OAKCONF.EXE` e a pasta `APP\`).
2. Dê 2 cliques em **`OAKCONF.EXE`** — ele sobe um servidor local temporário em `http://localhost:8765`, abre o painel automaticamente no navegador (sem abrir janela de terminal) e encerra sozinho quando você fecha a aba.
3. Clique em **Conectar OakFido2** e selecione **`One WebCCID Interface`**.

### 2. Instalar a Extensão no Brave / Chrome (`APP\INSTEXT.CMD`)
1. Dentro da pasta **`APP\`** na unidade **`OAKFIDO2`**, dê 2 cliques em **`INSTEXT.CMD`**.
2. Ele extrai a extensão para `%TEMP%\OakFido2-Ext`, copia o caminho e abre `brave://extensions`.
3. Ative o **Modo do desenvolvedor** → clique em **Carregar sem compactação** → cole (`Ctrl + V`) o caminho e selecione a pasta.
4. Na primeira vez que clicar no ícone da extensão, autorize a conexão USB na aba de pareamento. Depois disso, basta apertar **`Ctrl + Shift + O`** em qualquer site!

### 3. (Opcional) Cofre de Senhas (`VAULT.ENC` + Gravação na Flash)
Por segurança, o release público **não** inclui nenhum cofre de senhas. Para criar o seu:
1. Exporte suas senhas do Brave/Chrome em CSV (`name,url,username,password`).
2. Rode no terminal (exige Python 3 + `pip install cryptography`):
   ```bash
   python web-config/criptografar_cofre.py "caminho/para/Senhas.csv"
   ```
3. Digite sua Senha Mestra no terminal — o script gera `web-config/VAULT.ENC` (AES-256-GCM) e atualiza a imagem FAT12 automaticamente. Depois basta recompilar o `.uf2` e gravar na placa.
4. **Uso no dia a dia:** na primeira vez que destravar o cofre na extensão com o OakFido2 conectado, a chave fica salva na Flash da placa — nas próximas vezes, a aba **Senhas (Cofre)** abre **automaticamente** ao plugar o hardware, e você pode adicionar novas senhas direto na Flash pelo botão **`+ Nova`**.

---

## ⚠️ Aviso Importante de Segurança (Hardware RP2040)

- O microcontrolador **RP2040 não possui Secure Element dedicado**, Secure Boot nem criptografia de flash por hardware.
- Portanto, um atacante com **acesso físico** à placa e ferramentas de leitura de flash/SWD poderia extrair dados da memória flash QSPI externa.
- O **OakFido2** é excelente para **uso pessoal, estudos, laboratório e 2FA do dia a dia**, mas para contas corporativas críticas ou cenários com alto risco de furto físico, utilize uma chave comercial certificada com Secure Element (ou migre para chips com proteção de hardware como o RP2350).

---

## 🛠️ Como Compilar do Código-Fonte

Pré-requisitos: `CMake`, `Ninja`, `arm-none-eabi-gcc`, `Python 3` e `pico-sdk` (com `pioasm` e `picotool`).

```bash
# 1. Gerar a imagem FAT12 embutida
python web-config/build_fat12.py

# 2. Configurar e compilar para Waveshare RP2040-Zero
cmake -S . -B build -G Ninja \
  -DPICO_BOARD=waveshare_rp2040_zero \
  -DENABLE_EDDSA=1 \
  -DCMAKE_BUILD_TYPE=MinSizeRel

cmake --build build -j 8
```

O arquivo final será gerado em `build/pico_fido2.uf2`.

---

## 🙏 Créditos e Licença

- Baseado em [librekeys/pico-fido2](https://github.com/librekeys/pico-fido2) e [polhenarejos/pico-fido2](https://github.com/polhenarejos/pico-fido2).
- Distribuído sob licença **GPLv3 / AGPLv3** (consulte [LICENSE](LICENSE)).
