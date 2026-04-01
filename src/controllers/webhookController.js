module.exports = {
  verifyWebhook(req, res) {
    const verifyToken = process.env.WEBHOOK_VERIFY_TOKEN;
    const mode = req.query['hub.mode'];
    const token = req.query['hub.verify_token'];
    const challenge = req.query['hub.challenge'];
    if (mode && token) {
      if (mode === 'subscribe' && token === verifyToken) {
        console.log('Webhook verificado exitosamente');
        res.status(200).send(challenge);
      } else {
        res.status(403).send('Token de verificación incorrecto');
      }
    } else {
      res.status(400).send('Parámetros de verificación faltantes');
    }
  }
};
