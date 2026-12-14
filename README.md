# PDS-031 - Attestia : diplomes verifiables sur blockchain (Sepolia)

## Architecture
- `contracts/DiplomaRegistry.sol` : AccessControl (ADMIN, ISSUER), issue / revoke / verify.
- Hash = keccak256(nom|filiere|diplome|date|sel). Seul le hash + CID IPFS chiffre sont on-chain.
- Le QR code contient un lien avec les donnees + le sel : l'attestation papier est la seule source des donnees personnelles.
- Document PDF chiffre en AES-GCM (cle dans le QR), stocke sur IPFS (Pinata).

## Demarrage
```bash
npm install && cp .env.example .env     # renseigner RPC + cle de test
npm test
npm run deploy:sepolia                  # ecrit frontend/src/lib/deployment.json
cd frontend && npm install && cp .env.example .env && npm run dev
```
Ajouter un emetteur : `grantRole(ISSUER_ROLE, adresse)` depuis le compte admin (Etherscan > Write Contract).

## CI/CD/CT (.github/workflows/ci.yml)
- CI : lint Solidity, compilation, build frontend.
- CT : tests Hardhat + couverture a chaque push/PR.
- CD : deploiement frontend sur GitHub Pages (main), deploiement contrat sur Sepolia (declenchement manuel, secrets `SEPOLIA_RPC_URL`, `DEPLOYER_PRIVATE_KEY`).
