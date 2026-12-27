import {createCipheriv, createDecipheriv, randomBytes} from 'node:crypto'

function secret() {
  const value = process.env.EVAL_KEY_SECRET || ''
  if (!/^[a-f0-9]{64}$/i.test(value)) throw new Error('EVAL_KEY_SECRET must be 32 random bytes in hex')
  return Buffer.from(value, 'hex')
}

export function seal(value, shipment) {
  const iv = randomBytes(12)
  const cipher = createCipheriv('aes-256-gcm', secret(), iv)
  cipher.setAAD(Buffer.from(shipment))
  const ciphertext = Buffer.concat([cipher.update(value, 'utf8'), cipher.final()])
  return Buffer.concat([iv, cipher.getAuthTag(), ciphertext]).toString('base64url')
}

export function unseal(value, shipment) {
  const data = Buffer.from(value, 'base64url')
  const cipher = createDecipheriv('aes-256-gcm', secret(), data.subarray(0, 12))
  cipher.setAAD(Buffer.from(shipment))
  cipher.setAuthTag(data.subarray(12, 28))
  return Buffer.concat([cipher.update(data.subarray(28)), cipher.final()]).toString('utf8')
}
