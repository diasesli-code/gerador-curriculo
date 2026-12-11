const express = require('express');
const cors = require('cors');
const path = require('path');
const { MercadoPagoConfig, Payment } = require('mercadopago');

const app = express();
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));
const app = express();
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// Bloqueia o rastreamento da rota interna de pagamento pelo Google
app.get('/robots.txt', (req, res) => {
  res.type('text/plain');
  res.send("User-agent: *\nDisallow: /processar-pagamento");
});

const MODO_GRATUITO = process.env.MODO_GRATUITO === 'true';

const MODO_GRATUITO = process.env.MODO_GRATUITO === 'true';

const client = new MercadoPagoConfig({
    accessToken: process.env.MP_ACCESS_TOKEN || ''
});

app.get('/api/config', (req, res) => {
    res.json({
        publicKey: process.env.MP_PUBLIC_KEY || 'APP_USR-03ceefa2-871a-423e-a82d-ed3e7eb96c13',
        valor: MODO_GRATUITO ? 0 : 4.90,
        modoGratuito: MODO_GRATUITO
    });
});

app.post('/processar-pagamento', async (req, res) => {
    try {
        if (MODO_GRATUITO) {
            return res.json({
                id: 'teste-gratuito-' + Date.now(),
                status: 'approved',
                qr_code: null,
                qr_code_base64: null
            });
        }

        if (!process.env.MP_ACCESS_TOKEN) {
            console.error('ERRO: Variável MP_ACCESS_TOKEN não configurada no Easypanel.');
            return res.status(500).json({ error: 'Token do Mercado Pago não configurado no servidor.' });
        }

        const { formData } = req.body;
        const payment = new Payment(client);

        const body = {
            transaction_amount: 4.90,
            description: 'Currículo Profissional PDF',
            payment_method_id: formData.payment_method_id,
            payer: {
                email: formData.payer?.email || 'cliente@email.com',
                first_name: formData.payer?.first_name || 'Cliente',
                last_name: formData.payer?.last_name || 'Curriculo',
                ...(formData.payer?.identification && { identification: formData.payer.identification })
            }
        };

        if (formData.token) {
            body.token = formData.token;
            body.installments = Number(formData.installments) || 1;
            if (formData.issuer_id) body.issuer_id = formData.issuer_id;
        }

        const response = await payment.create({ body });

        res.json({
            id: response.id,
            status: response.status,
            qr_code: response.point_of_interaction?.transaction_data?.qr_code || null,
            qr_code_base64: response.point_of_interaction?.transaction_data?.qr_code_base64 || null
        });
    } catch (error) {
        console.error('Erro detalhado Mercado Pago:', JSON.stringify(error, null, 2));
        const motivo = error?.cause?.[0]?.description || error?.message || 'Erro ao processar pagamento';
        res.status(400).json({ error: motivo });
    }
});

app.get('/verificar-pagamento/:id', async (req, res) => {
    try {
        if (MODO_GRATUITO || String(req.params.id).startsWith('teste-gratuito')) {
            return res.json({ status: 'approved', aprovado: true });
        }

        const payment = new Payment(client);
        const response = await payment.get({ id: req.params.id });
        res.json({
            status: response.status,
            aprovado: response.status === 'approved'
        });
    } catch (error) {
        res.status(500).json({ error: 'Erro ao verificar status' });
    }
});

app.get('/robots.txt', (req, res) => {
    res.type('text/plain');
    res.send("User-agent: *\nAllow: /\nSitemap: https://curriculo.jaraguahub.com.br/sitemap.xml");
});

app.get('/sitemap.xml', (req, res) => {
    res.type('application/xml');
    res.send(`<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url>
    <loc>https://curriculo.jaraguahub.com.br/</loc>
    <changefreq>weekly</changefreq>
    <priority>1.0</priority>
  </url>
</urlset>`);
});

app.get('/ads.txt', (req, res) => {
    res.type('text/plain');
    res.send("google.com, pub-8825698523285344, DIRECT, f08c47fec0942fa0");
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
    console.log(`Servidor rodando na porta ${PORT} | Modo Gratuito: ${MODO_GRATUITO}`);
});
