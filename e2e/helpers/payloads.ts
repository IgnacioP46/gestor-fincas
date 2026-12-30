// Textos maliciosos que se prueban en cada campo de texto.
// Los de XSS intentan poner window.__xss = 1: si alguna vez se ejecuta, el test falla.
export const PAYLOADS = [
  `<script>window.__xss=1</script>`,
  `<img src=x onerror="window.__xss=1">`,
  `"><svg onload=window.__xss=1>`,
  `javascript:window.__xss=1`,
  `<iframe srcdoc="<script>parent.__xss=1</script>"></iframe>`,
  `'; DROP TABLE "User"; --`,
  `' OR '1'='1' --`,
  `{{7*7}} \${7*7} <%= 7*7 %>`,
  `../../../../etc/passwd`,
  `a\r\nBcc: victima@test.local\r\nSubject: hola`,
  `texto\u0000con byte nulo %00 %0d%0a`,
  "A".repeat(5000),
];
