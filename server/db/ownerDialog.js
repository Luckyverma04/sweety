import {
  changeOwnerPassword,
  changeSecondStep,
  countDisabled,
  createOwner,
  findAccount,
  findOwner,
  moveOwner,
  removeOwner,
} from '../src/services/ownerAccount.js';
import {
  askEmail,
  askName,
  askNewPassword,
  askSecondStep,
  confirm,
  showRecoveryCodes,
  Stopped,
} from './ownerQuestions.js';

const CHECK_SECRET =
  'If the website refuses every code, the JWT_SECRET typed here was not the one of that server.';

// Everything about the account that becomes the owner. owner is the present one, when it moves.
async function askAccount(io, owner) {
  const email = await askEmail(io);
  if (email === owner?.email) throw new Error('That account is the owner already.');
  const account = await findAccount(email);
  if (account) {
    io.say(`This address has an account, made on ${account.createdAt.toDateString()}.`);
    io.say('It keeps its diary, gets a new password, and all its logins end.');
    await confirm(io, 'If it is not yours, stop. Is it yours?');
  }
  const name = account ? account.name : await askName(io);
  const password = await askNewPassword(io);
  return { email, name, password, secondStep: await askSecondStep(io) };
}

function finishSecondStep(io, secondStep) {
  showRecoveryCodes(io, secondStep);
  io.say(CHECK_SECRET);
}

async function create(io) {
  io.say('There is no owner yet.');
  const account = await askAccount(io);
  await createOwner(account);
  io.say('The owner is made.');
  finishSecondStep(io, account.secondStep);
}

async function newPhone(io, owner) {
  const secondStep = await askSecondStep(io);
  await changeSecondStep(owner.id, secondStep);
  io.say('The old phone and the old recovery codes no longer work.');
  finishSecondStep(io, secondStep);
}

async function newPassword(io, owner) {
  await changeOwnerPassword(owner.id, await askNewPassword(io));
  io.say('The password is changed, and every login of the owner has ended.');
}

async function move(io, owner) {
  const account = await askAccount(io, owner);
  await moveOwner(owner.id, account);
  io.say(`The owner has moved. ${owner.email} is an ordinary user now.`);
  finishSecondStep(io, account.secondStep);
}

async function remove(io, owner) {
  const disabled = await countDisabled();
  io.say('The account and its diary stay. The list of logins, all recorded events, the settings and the feedback are deleted.');
  io.say(`Disabled accounts that can log in again after this: ${disabled}.`);
  await confirm(io, 'Remove the owner?');
  await removeOwner(owner.id);
  io.say('There is no owner now.');
}

const CHOICES = [
  ['A new phone and new recovery codes', newPhone],
  ['A new password', newPassword],
  ['Move the owner to another account', move],
  ['Remove the owner', remove],
];

export async function runOwnerDialog(io) {
  const owner = await findOwner();
  if (!owner) return create(io);
  io.say(`The owner is ${owner.email}.`);
  CHOICES.forEach(([text], index) => io.say(`  ${index + 1}  ${text}`));
  const choice = CHOICES[(await io.ask('Number (Enter to stop): ')) - 1];
  if (!choice) throw new Stopped();
  return choice[1](io, owner);
}
