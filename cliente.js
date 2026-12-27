/* Motor dos formulários de cliente. Um arquivo só serve os quatro formulários.
   Segue 02_PADROES\SITES\padrao-formulario-proprio.md: campo-isca, tempo mínimo
   e conferência no servidor (no Apps Script). Nada de senha, cartão ou documento.
   Para trocar o endereço do Apps Script, mexa só na linha ENDPOINT abaixo. */
(function(){
  'use strict';
  var ENDPOINT = 'https://script.google.com/macros/s/AKfycbzixy5Bd-d-bUHKCXEZqTEmZRMR7Ffrz6oR-fm6VoldI9M-In4EwLozcQ7VvtKlRsqj/exec';
  var TEMPO_MINIMO = 6000; /* 6 segundos: ninguém de verdade preenche mais rápido */

  /* ---- barra de acessibilidade ---- */
  var barra = document.querySelector('.a11y');
  if (barra) {
    var html = document.documentElement;
    var zoom = 100;
    try { /* o navegador pode bloquear o armazenamento; se bloquear, segue sem salvar */
      if (localStorage.getItem('lb-contraste') === '1') html.classList.add('contraste');
      if (localStorage.getItem('lb-parar') === '1') html.classList.add('parar');
      zoom = parseInt(localStorage.getItem('lb-zoom') || '100', 10) || 100;
    } catch (e) {}
    function aplicaZoom(){ html.style.fontSize = (zoom === 100 ? '' : zoom + '%'); }
    function guarda(chave, valor){ try { localStorage.setItem(chave, valor); } catch (e) {} }
    aplicaZoom();
    barra.querySelectorAll('[data-a11y]').forEach(function(b){
      var qual = b.getAttribute('data-a11y');
      if (qual === 'contraste' || qual === 'parar') {
        b.setAttribute('aria-pressed', html.classList.contains(qual) ? 'true' : 'false');
      }
      b.addEventListener('click', function(){
        if (qual === 'maior') { zoom = Math.min(zoom + 15, 160); aplicaZoom(); guarda('lb-zoom', zoom); return; }
        if (qual === 'padrao') {
          zoom = 100; aplicaZoom(); guarda('lb-zoom', 100);
          html.classList.remove('contraste', 'parar');
          guarda('lb-contraste', '0'); guarda('lb-parar', '0');
          barra.querySelectorAll('[aria-pressed]').forEach(function(o){ o.setAttribute('aria-pressed', 'false'); });
          return;
        }
        var ligado = html.classList.toggle(qual);
        b.setAttribute('aria-pressed', ligado ? 'true' : 'false');
        guarda('lb-' + qual, ligado ? '1' : '0');
      });
    });
  }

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

    fetch(ENDPOINT, {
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
})();
