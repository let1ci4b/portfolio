/* Motor dos formulários de cliente. Um arquivo só serve os quatro formulários.
   Segue 02_PADROES\SITES\padrao-formulario-proprio.md: campo-isca, tempo mínimo
   e conferência no servidor (no Apps Script). Nada de senha, cartão ou documento.
   Para trocar o endereço do Apps Script, mexa só na linha ENDPOINT abaixo. */
(function(){
  'use strict';
  var ENDPOINT = 'https://script.google.com/macros/s/AKfycbzixy5Bd-d-bUHKCXEZqTEmZRMR7Ffrz6oR-fm6VoldI9M-In4EwLozcQ7VvtKlRsqj/exec';

  /* O formulário do contrato manda para OUTRA planilha, separada das demais,
     porque guarda CPF e endereço. Cole aqui o endereço do segundo Apps Script. */
  var ENDPOINT_CONTRATO = 'https://script.google.com/macros/s/AKfycbylOjA-6jiaTWalhmkGrI7Me3yEEeeplJC6FR873OCip_caoA7Bf-jOWfebvdTqbBQIMQ/exec';

  /* Link para a pessoa avaliar no Google. Enquanto estiver vazio, o bloco do Google
     nem aparece na página do depoimento — só o formulário. Quando o Perfil de Empresa
     estiver no ar, cole aqui o endereço de avaliação e pronto, não precisa mexer em mais nada. */
  var LINK_GOOGLE_AVALIACAO = '';
  var TEMPO_MINIMO = 6000; /* 6 segundos: ninguém de verdade preenche mais rápido */

  /* ---- menu de acessibilidade: o mesmo do site ----
     Mesma chave de memória ('lb-a11y') e mesmas classes (html.a-*) do index.html,
     então o ajuste feito no site continua valendo aqui e vice-versa. */
  var raiz = document.documentElement;
  var ZOOMS = [0.9, 1, 1.15, 1.3, 1.45, 1.6];
  var estado = { v: 2, zoom: 1, ops: {} };
  try { estado = JSON.parse(localStorage.getItem('lb-a11y')) || estado; } catch (e) {}
  if (estado.v !== 2) { estado.zoom = Math.min(5, (estado.zoom | 0) + 1); estado.v = 2; }

  /* aplica antes de desenhar a tela, para não piscar */
  raiz.style.setProperty('--zoom', ZOOMS[estado.zoom] || 1);
  Object.keys(estado.ops || {}).forEach(function (o) {
    if (estado.ops[o]) raiz.classList.add('a-' + o);
  });

  function montarMenu() {
    var abrirBtn = document.getElementById('a11y-abrir');
    var painel = document.getElementById('a11y-painel');
    if (!abrirBtn || !painel) return;
    var valor = document.getElementById('tam-valor');

    function salvar() { try { localStorage.setItem('lb-a11y', JSON.stringify(estado)); } catch (e) {} }
    function aplicar() {
      raiz.style.setProperty('--zoom', ZOOMS[estado.zoom]);
      if (valor) valor.textContent = Math.round(ZOOMS[estado.zoom] * 100) + '%';
      painel.querySelectorAll('.a11y-op').forEach(function (b) {
        var o = b.getAttribute('data-op'), ligado = !!estado.ops[o];
        raiz.classList.toggle('a-' + o, ligado);
        b.setAttribute('aria-pressed', ligado ? 'true' : 'false');
      });
    }
    function abrir(on) {
      painel.hidden = !on;
      abrirBtn.setAttribute('aria-expanded', on ? 'true' : 'false');
      if (on) painel.querySelector('button').focus(); else abrirBtn.focus();
    }
    abrirBtn.addEventListener('click', function () { abrir(painel.hidden); });
    document.getElementById('a11y-fechar').addEventListener('click', function () { abrir(false); });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && !painel.hidden) abrir(false);
    });
    painel.querySelectorAll('[data-zoom]').forEach(function (b) {
      b.addEventListener('click', function () {
        estado.zoom = Math.max(0, Math.min(ZOOMS.length - 1, estado.zoom + (+b.getAttribute('data-zoom'))));
        aplicar(); salvar();
      });
    });
    painel.querySelectorAll('.a11y-op').forEach(function (b) {
      b.addEventListener('click', function () {
        var o = b.getAttribute('data-op');
        estado.ops[o] = !estado.ops[o];
        aplicar(); salvar();
      });
    });
    document.getElementById('a11y-reset').addEventListener('click', function () {
      estado = { v: 2, zoom: 1, ops: {} };
      ['contraste','fonte','espaco','links','parar','cursor','guia','enfeites'].forEach(function (o) {
        raiz.classList.remove('a-' + o);
      });
      aplicar(); salvar();
    });
    var guia = document.getElementById('guia');
    if (guia) document.addEventListener('pointermove', function (e) {
      if (raiz.classList.contains('a-guia')) guia.style.top = (e.clientY - 24) + 'px';
    });
    aplicar();
  }

  function montarGoogle() {
    var caixa = document.getElementById('bloco-google');
    if (!caixa) return;
    var ok = /^https:\/\/(g\.page|search\.google\.com|maps\.app\.goo\.gl)\//.test(LINK_GOOGLE_AVALIACAO);
    if (!ok) return;            /* sem link, o bloco continua escondido */
    var destino = caixa.querySelector('.google-botao');
    var a = document.createElement('a');
    a.className = 'btn btn-principal';
    a.href = LINK_GOOGLE_AVALIACAO;
    a.target = '_blank';
    a.rel = 'noopener';
    a.textContent = 'Avaliar no Google';
    var aviso = document.createElement('span');
    aviso.className = 'sr-only';
    aviso.textContent = ' (abre em nova aba)';
    a.appendChild(aviso);
    destino.appendChild(a);
    caixa.hidden = false;
  }

  function montarPagina() {
  /* ---- botão da pasta do Drive (briefing) ----
     A Letícia manda o link assim: briefing.html?pasta=<endereço da pasta no Drive>.
     Só aceita endereço do próprio Google, para ninguém conseguir pendurar outro link na página. */
  var caixaPasta = document.querySelector('[data-pasta] .pasta-botao');
  if (caixaPasta) {
    var busca = new URLSearchParams(location.search);
    var endereco = busca.get('pasta') || '';
    var permitido = /^https:\/\/(drive|docs)\.google\.com\//.test(endereco);
    if (permitido) {
      var a = document.createElement('a');
      a.className = 'btn btn-secundario';
      a.href = endereco;
      a.target = '_blank';
      a.rel = 'noopener';
      a.textContent = 'Abrir a minha pasta para enviar os arquivos';
      var aviso = document.createElement('span');
      aviso.className = 'sr-only';
      aviso.textContent = ' (abre em nova aba)';
      a.appendChild(aviso);
      caixaPasta.appendChild(a);
    }
  }

  /* ---- formulário ---- */
  var form = document.querySelector('form[data-formulario]');
  if (!form) return;

  var nomeFormulario = form.getAttribute('data-formulario');
  var sucesso = document.getElementById('sucesso');
  var erroGeral = document.getElementById('erro-geral');
  var botao = form.querySelector('button[type=submit]');
  var abriuEm = form.querySelector('input[name=abriu_em]');
  if (abriuEm) abriuEm.value = Date.now();

  function caixaErro(campo){
    var id = campo.getAttribute('aria-describedby');
    if (!id) return null;
    return document.getElementById(id.split(' ').filter(function(x){ return x.indexOf('erro-') === 0; })[0] || id);
  }
  function marca(campo, msg){
    var cx = caixaErro(campo);
    if (cx) cx.textContent = msg || '';
    if (campo.tagName === 'FIELDSET') {
      if (msg) campo.setAttribute('data-erro', 'sim'); else campo.removeAttribute('data-erro');
    } else {
      if (msg) campo.setAttribute('aria-invalid', 'true'); else campo.removeAttribute('aria-invalid');
    }
  }
  function soDigitos(v){ return (v || '').replace(/\D/g, ''); }

  /* CPF e CNPJ têm dígitos de conferência: dá para saber que o número está errado
     sem consultar nada. Vale a pena porque CPF trocado num contrato é problema sério. */
  function cpfValido(v) {
    var n = soDigitos(v);
    if (n.length !== 11 || /^(\d)\1{10}$/.test(n)) return false;
    for (var t = 9; t < 11; t++) {
      var soma = 0;
      for (var i = 0; i < t; i++) soma += parseInt(n[i], 10) * ((t + 1) - i);
      var d = (soma * 10) % 11 % 10;
      if (d !== parseInt(n[t], 10)) return false;
    }
    return true;
  }
  function cnpjValido(v) {
    var n = soDigitos(v);
    if (n.length !== 14 || /^(\d)\1{13}$/.test(n)) return false;
    var calc = function (base) {
      var pesos = base === 12 ? [5,4,3,2,9,8,7,6,5,4,3,2] : [6,5,4,3,2,9,8,7,6,5,4,3,2];
      var soma = 0;
      for (var i = 0; i < base; i++) soma += parseInt(n[i], 10) * pesos[i];
      var r = soma % 11;
      return r < 2 ? 0 : 11 - r;
    };
    return calc(12) === parseInt(n[12], 10) && calc(13) === parseInt(n[13], 10);
  }
  function emailValido(v) { return /^[^@\s]+@[^@\s.]+\.[^@\s]{2,}$/.test((v || '').trim()); }

  /* limpa o erro assim que a pessoa corrige */
  form.querySelectorAll('input,textarea,select').forEach(function(c){
    c.addEventListener('input', function(){
      if (c.getAttribute('aria-invalid')) marca(c, '');
      var fs = c.closest('fieldset[data-erro]');
      if (fs) marca(fs, '');
    });
    c.addEventListener('change', function(){
      var fs = c.closest('fieldset[data-erro]');
      if (fs) marca(fs, '');
      if (c.type === 'checkbox' && c.checked && c.getAttribute('aria-invalid')) marca(c, '');
    });
  });

  /* mostra ou esconde blocos conforme a resposta: data-mostra-se="campo=valor" */
  function atualizaCondicionais(){
    form.querySelectorAll('[data-mostra-se]').forEach(function(bloco){
      var regra = bloco.getAttribute('data-mostra-se').split('=');
      var campo = regra[0], valores = (regra[1] || '').split('|');
      var marcados = Array.prototype.slice
        .call(form.querySelectorAll('[name="' + campo + '"]'))
        .filter(function(i){ return (i.type === 'checkbox' || i.type === 'radio') ? i.checked : !!i.value; })
        .map(function(i){ return i.value; });
      var mostra = valores.some(function(v){ return marcados.indexOf(v) > -1; });
      bloco.hidden = !mostra;
      if (!mostra) {
        bloco.querySelectorAll('[aria-invalid]').forEach(function(c){ marca(c, ''); });
        if (bloco.tagName === 'FIELDSET') marca(bloco, '');
      }
    });
  }
  form.addEventListener('change', atualizaCondicionais);
  atualizaCondicionais();

  function confere(){
    var faltas = [];
    /* campos de texto obrigatórios */
    form.querySelectorAll('input[required],textarea[required],select[required]').forEach(function(c){
      if (c.closest('[hidden]')) return;
      if (c.type === 'checkbox') {
        if (!c.checked) { marca(c, c.getAttribute('data-erro-msg') || 'Marque esta caixa para continuar.'); faltas.push(c); }
        return;
      }
      if (!c.value.trim()) {
        marca(c, c.getAttribute('data-erro-msg') || 'Esta resposta é obrigatória.');
        faltas.push(c);
      } else if (c.type === 'tel' && soDigitos(c.value).length < 10) {
        marca(c, 'Esse número parece incompleto. Escreva com DDD, assim: (48) 90000-0000.');
        faltas.push(c);
      } else {
        var qual = c.getAttribute('data-valida');
        if (qual === 'cpf' && !cpfValido(c.value)) {
          marca(c, 'Esse CPF não confere. Veja se não faltou ou sobrou algum número.');
          faltas.push(c);
        } else if (qual === 'cnpj' && !cnpjValido(c.value)) {
          marca(c, 'Esse CNPJ não confere. Veja se não faltou ou sobrou algum número.');
          faltas.push(c);
        } else if (qual === 'email' && !emailValido(c.value)) {
          marca(c, 'Esse e-mail parece incompleto. Confira se tem o @ e o ponto.');
          faltas.push(c);
        }
      }
    });
    /* grupos obrigatórios (fieldset com data-obrigatorio) */
    form.querySelectorAll('fieldset[data-obrigatorio]').forEach(function(fs){
      if (fs.hidden || fs.closest('[hidden]')) return;
      if (!fs.querySelector('input:checked')) {
        marca(fs, fs.getAttribute('data-erro-msg') || 'Escolha pelo menos uma opção.');
        faltas.push(fs);
      }
    });
    return faltas;
  }

  function juntaRespostas(){
    var dados = { formulario: nomeFormulario };
    var vistos = {};
    form.querySelectorAll('input,textarea,select').forEach(function(c){
      if (!c.name) return;
      if ((c.type === 'checkbox' || c.type === 'radio') && !c.checked) return;
      if (c.closest('[hidden]') && c.name !== 'site_web' && c.name !== 'abriu_em') return;
      if (vistos[c.name]) { dados[c.name] += ' | ' + c.value; }
      else { dados[c.name] = (c.type === 'checkbox' && c.value === 'on') ? 'sim' : c.value; vistos[c.name] = true; }
    });
    return dados;
  }

  form.addEventListener('submit', function(ev){
    ev.preventDefault();
    erroGeral.textContent = '';
    var faltas = confere();
    if (faltas.length) {
      erroGeral.textContent = faltas.length === 1
        ? 'Falta uma resposta. Veja a mensagem em vermelho logo abaixo do campo.'
        : 'Faltam ' + faltas.length + ' respostas. Veja as mensagens em vermelho ao lado dos campos.';
      var alvo = faltas[0];
      (alvo.querySelector('input,textarea,select') || alvo).focus();
      alvo.scrollIntoView({ block: 'center' });
      return;
    }
    botao.setAttribute('aria-disabled', 'true');
    botao.textContent = 'Enviando...';

    var destino = form.getAttribute('data-endpoint') === 'contrato' ? ENDPOINT_CONTRATO : ENDPOINT;
    fetch(destino, {
      method: 'POST',
      mode: 'no-cors',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(juntaRespostas())
    }).then(function(){
      form.hidden = true;
      sucesso.hidden = false;
      sucesso.focus();
      sucesso.scrollIntoView({ block: 'start' });
    }).catch(function(){
      botao.removeAttribute('aria-disabled');
      botao.textContent = 'Enviar';
      erroGeral.textContent = 'Não consegui enviar agora. Tente de novo em instantes ou me chame no WhatsApp (48) 98464-3055.';
      erroGeral.focus();
    });
  });
  } /* fim de montarPagina */

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () { montarMenu(); montarGoogle(); montarPagina(); });
  } else { montarMenu(); montarGoogle(); montarPagina(); }
})();
