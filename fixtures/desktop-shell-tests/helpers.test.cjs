const test=require('node:test');const assert=require('node:assert/strict');const {extractLocalUrl,isLoopbackUrl,portableHome}=require('../helpers.cjs');
test('backend URL parser extracts loopback only',()=>{
 assert.equal(extractLocalUrl('Interfaccia: http://127.0.0.1:23456\n'),'http://127.0.0.1:23456');
 assert.equal(extractLocalUrl('Apri: http://192.168.1.10:5000'),null);
 assert.equal(extractLocalUrl('https://evil.example/'),null);
});
test('URL policy rejects file and network URLs',()=>{
 assert.equal(isLoopbackUrl('file:///etc/passwd'),false);assert.equal(isLoopbackUrl('http://8.8.8.8:1111'),false);
 assert.equal(isLoopbackUrl('http://localhost:5000/'),true);
});
test('portable home respects executable directory',()=>{
 assert.equal(portableHome({PORTABLE_EXECUTABLE_DIR:'C:\\Kure'}, {getPath:()=>'/other/engine.exe'}),'/other'); // on Linux, Windows path is not absolute
 assert.equal(portableHome({PORTABLE_EXECUTABLE_DIR:'/tmp/kure'}, {getPath:()=>'/other'}),'/tmp/kure');
});
