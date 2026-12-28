/**
 * Copia o decodificador das texturas KTX2 do three.js para public/corrida3d/basis,
 * sem `new Function`.
 *
 * O original monta cada função a partir de um texto, e a CSP do site (render.yaml)
 * proíbe isso: no ar, a grama, o asfalto, a brita e as árvores da corrida 3D não
 * carregavam. Aqui a parte que monta as funções vira uma função comum, que faz o
 * mesmo. O .wasm é o original.
 *
 * Uso: node scripts/preparar-basis.mjs, a cada versão nova do three.js
 * (test/basis-sem-eval.test.ts avisa quando a cópia ficou para trás).
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ORIGEM = join(
    dirname(fileURLToPath(import.meta.resolve('three/examples/jsm/loaders/KTX2Loader.js'))),
    '../libs/basis',
);
const DESTINO = resolve(import.meta.dirname, '../public/corrida3d/basis');

const AVISO =
    '/* Basis Universal, do three.js (Apache 2.0). Mudado por scripts/preparar-basis.mjs: não usa new Function. */\n';

// Mesmos nomes e mesma ordem do original (embind, do Emscripten): converte os
// argumentos, chama o WebAssembly, solta o que foi alocado e converte a resposta.
const CHAMAR_O_WASM = `function craftInvokerFunction(humanName,argTypes,classType,cppInvokerFunc,cppTargetFunc,isAsync){
if(argTypes.length<2){throwBindingError("argTypes array size mismatch! Must at least get return value and 'this' types!")}
if(isAsync){throwBindingError("async functions are not supported")}
var isClassMethodFunc=argTypes[1]!==null&&classType!==null;
var needsDestructorStack=usesDestructorStack(argTypes);
var returns=argTypes[0].name!=="void";
var expected=argTypes.length-2;
var invokerFn=function(...args){
if(args.length!==expected){throwBindingError("function "+humanName+" called with "+args.length+" arguments, expected "+expected)}
var destructors=needsDestructorStack?[]:null;
var wired=[];
if(isClassMethodFunc){wired.push(argTypes[1]["toWireType"](destructors,this))}
for(var i=0;i<expected;++i){wired.push(argTypes[i+2]["toWireType"](destructors,args[i]))}
var rv=cppInvokerFunc(cppTargetFunc,...wired);
if(needsDestructorStack){runDestructors(destructors)}else{
var first=isClassMethodFunc?1:2;
for(var j=first;j<argTypes.length;++j){if(argTypes[j].destructorFunction!==null){argTypes[j].destructorFunction(wired[j-first])}}}
if(returns){return argTypes[0]["fromWireType"](rv)}
};
return createNamedFunction(humanName,invokerFn)}`;

// O caminho contrário: o WebAssembly chamando uma função do JavaScript.
const CHAMAR_O_JS = `var __emval_get_method_caller=(argCount,argTypes,kind)=>{
var types=emval_lookupTypes(argCount,argTypes);
var retType=types.shift();
var invokerFunction=function(obj,func,destructorsRef,args){
var offset=0;
var values=types.map(type=>{var value=type.readValueFromPointer(args+offset);offset+=type["argPackAdvance"];return value});
var rv=kind===1?new func(...values):kind===0?func.call(obj,...values):func.call(...values);
if(!retType.isVoid){return emval_returnValue(retType,destructorsRef,rv)}
};
return emval_addMethodCaller(createNamedFunction("methodCaller<("+types.map(t=>t.name).join(", ")+") => "+retType.name+">",invokerFunction))};`;

const TROCAS = [
    ['function newFunc(', 'var __embind_register_class_constructor=', CHAMAR_O_WASM],
    ['var __emval_get_method_caller=', 'var __emval_get_module_property=', CHAMAR_O_JS],
];

/** O decodificador sem `new Function`. Para com erro se o original mudou de forma. */
export function semEval(original) {
    let novo = original;
    for (const [comeco, proximo, troca] of TROCAS) {
        const inicio = novo.indexOf(comeco);
        const fim = novo.indexOf(proximo, inicio);
        if (inicio < 0 || fim < 0) {
            throw new Error(`O decodificador do three.js mudou: não achei "${comeco}".`);
        }
        novo = novo.slice(0, inicio) + troca + novo.slice(fim);
    }
    if (/\bnewFunc\b|\beval\(|new Function\b/.test(novo)) {
        throw new Error('Ainda sobrou código montado a partir de texto no decodificador.');
    }
    return AVISO + novo;
}

export const original = (nome) => readFileSync(join(ORIGEM, nome));

if (process.argv[1] === fileURLToPath(import.meta.url)) {
    writeFileSync(
        join(DESTINO, 'basis_transcoder.js'),
        semEval(original('basis_transcoder.js').toString('utf8')),
    );
    writeFileSync(join(DESTINO, 'basis_transcoder.wasm'), original('basis_transcoder.wasm'));
    console.log(`Decodificador em ${DESTINO}.`);
}
