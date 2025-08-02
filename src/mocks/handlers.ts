import { http, HttpResponse } from 'msw';
const serverURL = import.meta.env.VITE_REACT_APP_SERVER_URL;
export const handlers = [
  http.get(`${serverURL}chattr/check-auth`, () => {
    return HttpResponse.json({
      login: "success",
    })
  }),
];
