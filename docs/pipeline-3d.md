# Pipeline dos modelos 3D

Converte qualquer modelo (`.blend`, `.fbx`, `.obj`, `.gltf`, `.glb`) para `.glb` e otimiza para a web, sem mudar os nomes das peças. O que cada etapa faz está no começo de `apps/web/scripts/pipeline-3d.mjs`.

```sh
pnpm --filter @drs/web pipeline-3d <entrada> <saída>
```

Sem as pastas, lê `modelos-3d/entrada` e grava em `modelos-3d/saida`, na raiz do repositório (fora do git). Os originais não são alterados. `--malha=meshopt` troca o Draco pelo meshopt e `--qualidade=95` muda o WebP.

`.blend`, `.fbx` e `.obj` precisam do [Blender](https://www.blender.org/download/) instalado. Se ele não for achado sozinho, passe `--blender="C:\...\blender.exe"`.

Entre os formatos do mesmo carro, prefira `.glb`, `.gltf` ou `.blend`: `.fbx` e `.obj` perdem as texturas de aspereza e metal, e o `.obj` também perde a hierarquia.

## Abrir no site

O site já abre os arquivos feitos com `--malha=meshopt`. Para os de Draco falta uma mudança, em `apps/web/src/features/garagem/modelo.ts`:

```ts
import { DRACO_GLTF_CONFIG, DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';

let carregador: GLTFLoader | undefined;

function oCarregador() {
    // Um DRACOLoader só para o site todo: cada um abre os próprios workers.
    carregador ??= new GLTFLoader()
        .setDRACOLoader(new DRACOLoader().setDecoderPath(DRACO_GLTF_CONFIG).setWorkerLimit(2))
        .setMeshoptDecoder(MeshoptDecoder);
    return carregador;
}
```

O `DRACO_GLTF_CONFIG` vem do próprio three: o Vite publica o decodificador da mesma versão, sem copiar nada para `public/`. Ele só é baixado quando aparece um `.glb` com Draco.

O decodificador roda num worker criado em `blob:`: a `Content-Security-Policy` do `render.yaml` já libera (`worker-src 'self' blob:`). Sem isso o carro nunca termina de carregar no site no ar, mesmo funcionando no computador.

## Draco ou meshopt

Tamanho final, com as mesmas texturas e a mesma precisão:

| Carro         | Original | Draco   | meshopt |
| ------------- | -------- | ------- | ------- |
| Red Bull RB22 | 35,78 MB | 5,23 MB | 6,28 MB |
| Lotus 98T     | 35,49 MB | 8,28 MB | 7,48 MB |
| McLaren MP4/5 | 24,29 MB | 6,92 MB | 3,66 MB |
| Williams FW16 | 11,81 MB | 1,71 MB | 1,81 MB |

O Draco ganha em malhas simples; o meshopt, nas que trazem tangentes e várias coordenadas de textura.
