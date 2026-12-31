import { readFileSync } from 'node:fs'
import path from 'node:path'

import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing'
import { deleteDoc, doc, getDoc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore'
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest'

// Enquiries are only ever created by the server (app/api/enquiry and
// app/api/visit-request, through the Admin API, which rules do not apply to).
// A public create would skip the rate limit and the spam check, so the browser
// may not create one. The admin may (to restore a held message) and manages the
// spam box (`heldEnquiries`) and the sender blocklist (`blockedSenders`).

let testEnv: RulesTestEnvironment

const enquiry = (overrides: Record<string, unknown> = {}) => ({
  name: 'Jane Smith',
  email: 'jane@example.com',
  phone: '07700900000',
  service: 'Initial Assessment',
  message: 'I would like help with recurring shoulder pain after exercise.',
  status: 'new',
  source: 'website-contact-form',
  createdAt: serverTimestamp(),
  ...overrides,
})

const admin = () => testEnv.authenticatedContext('admin-uid', { admin: true, email: 'hello@physioonclick.co.uk' }).firestore()
const patient = () => testEnv.authenticatedContext('patient-uid', { email: 'jane@example.com' }).firestore()
const anonymous = () => testEnv.unauthenticatedContext().firestore()

beforeAll(async () => {
  testEnv = await initializeTestEnvironment({
    projectId: 'physioonclick',
    firestore: {
      rules: readFileSync(path.resolve(__dirname, '../../firestore.rules'), 'utf8'),
      host: '127.0.0.1',
      port: 8080,
    },
  })
})

afterAll(async () => {
  await testEnv?.cleanup()
})

beforeEach(async () => {
  await testEnv.clearFirestore()
})

describe('enquiries', () => {
  it('denies a visitor creating an enquiry straight from the browser, even a valid-looking one', async () => {
    await assertFails(setDoc(doc(anonymous() as never, 'enquiries/e1'), enquiry()))
  })

  it('denies a signed-in patient creating one too', async () => {
    await assertFails(setDoc(doc(patient() as never, 'enquiries/e1'), enquiry()))
  })

  it('lets the admin create one (restoring a held message)', async () => {
    await assertSucceeds(setDoc(doc(admin() as never, 'enquiries/e1'), enquiry()))
  })

  it('still lets the admin read, update status and delete', async () => {
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore() as never, 'enquiries/e1'), enquiry())
    })
    const db = admin()
    await assertSucceeds(getDoc(doc(db as never, 'enquiries/e1')))
    await assertSucceeds(updateDoc(doc(db as never, 'enquiries/e1'), { status: 'in-progress' }))
    await assertSucceeds(deleteDoc(doc(db as never, 'enquiries/e1')))
  })

  it('lets a patient read only an enquiry written with their own email', async () => {
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore() as never, 'enquiries/mine'), enquiry())
      await setDoc(doc(ctx.firestore() as never, 'enquiries/theirs'), enquiry({ email: 'other@example.com' }))
    })
    await assertSucceeds(getDoc(doc(patient() as never, 'enquiries/mine')))
    await assertFails(getDoc(doc(patient() as never, 'enquiries/theirs')))
    await assertFails(getDoc(doc(anonymous() as never, 'enquiries/mine')))
  })
})

describe.each([
  ['heldEnquiries', 'h1', enquiry({ status: 'held', spamHeld: true })],
  ['blockedSenders', 'email:mail@examplestudio.eu', { kind: 'email', value: 'mail@examplestudio.eu', createdAt: serverTimestamp() }],
])('%s', (collectionName, id, data) => {
  const path = `${collectionName}/${id}`

  it('is fully open to the admin', async () => {
    const db = admin()
    await assertSucceeds(setDoc(doc(db as never, path), data))
    await assertSucceeds(getDoc(doc(db as never, path)))
    await assertSucceeds(deleteDoc(doc(db as never, path)))
  })

  it('is closed to visitors and patients, for reading and writing', async () => {
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore() as never, path), data)
    })
    for (const db of [anonymous(), patient()]) {
      await assertFails(getDoc(doc(db as never, path)))
      await assertFails(setDoc(doc(db as never, path), data))
      await assertFails(deleteDoc(doc(db as never, path)))
    }
  })
})
