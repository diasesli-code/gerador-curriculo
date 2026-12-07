const express = require('express');
const cors = require('cors');
const { MercadoPagoConfig, Payment } = require('mercadopago');

const app = express();
app.use(cors());
app.use(express.json());
app.use(express.static('public'));

const client = new MercadoPagoConfig({ 
    accessToken: process.env.MP_ACCESS_TOKEN 
});
const payment = new Payment(client);

const pagamentosAprovados = new Set();

app.post('/processar-pagamento', async (req, res) => {
    try {
        const { formData } = req.body;
        const response = await payment.create({
            body: {
                transaction_amount: 1.00,
                description: 'Download Currículo Profissional PDF',
                payment_method_id: formData.payment_method_id,
                payer: {
                    email: formData.payer.email,
                    identification: formData.payer.identification
                },
                token: formData.token,
                installments: formData.installments,
                issuer_id: formData.issuer_id,
                notification_url: 'https://curriculo.jaraguahub.com.br/webhook' 
            }
        });

        if (response.status === 'approved') {
            pagamentosAprovados.add(String(response.id));
        }

        res.json({
            id: response.id,
            status: response.status,
            qr_code: response.point_of_interaction?.transaction_data?.qr_code,
            qr_code_base64: response.point_of_interaction?.transaction_data?.qr_code_base64
        });
    } catch (error) {
        console.error('Erro ao processar pagamento:', error);
        res.status(500).json({ error: 'Erro ao processar pagamento' });
    }
});

app.post('/webhook', async (req, res) => {
    const { type, data } = req.body;
    if (type === 'payment' && data?.id) {
        try {
            const info = await payment.get({ id: data.id });
            if (info.status === 'approved') {
                pagamentosAprovados.add(String(data.id));
            }
        } catch (err) {
            console.error('Erro no webhook:', err);
        }
    }
    res.sendStatus(200);
});

app.get('/verificar-pagamento/:id', (req, res) => {
    const pago = pagamentosAprovados.has(String(req.params.id));
    res.json({ aprovado: pago });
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
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
    console.log(`Servidor rodando na porta ${PORT}`);
});
