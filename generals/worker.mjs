import {simulate} from './simulate.mjs';
self.onmessage = async ({data}) => {
  try {self.postMessage(await simulate(data));}
  catch (error) {self.postMessage({error:error.message});}
};
