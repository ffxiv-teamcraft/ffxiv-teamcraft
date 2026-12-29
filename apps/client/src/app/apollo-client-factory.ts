import { ApolloLink, InMemoryCache } from '@apollo/client/core';
import { HttpLink } from 'apollo-angular/http';
import { AuthFacade } from './+state/auth.facade';
import { setContext } from '@apollo/client/link/context';
import { RemoveTypenameFromVariablesLink } from '@apollo/client/link/remove-typename';
import { filter, firstValueFrom } from 'rxjs';
import { map } from 'rxjs/operators';

export function apolloClientFactory(httpLink: HttpLink, authFacade: AuthFacade) {
  const httpL = httpLink.create({ uri: 'https://gubal.ffxivteamcraft.com/graphql' });

  const httpAuth = setContext((operation, context) => {
    return firstValueFrom(authFacade.idToken$.pipe(
      filter((token: any) => token.claims['https://hasura.io/jwt/claims'] !== undefined),
      map(idToken => {
        return {
          headers: {
            Authorization: `Bearer ${idToken.token}`
          }
        };
      })
    ));
  });

  // Apollo Client 4 always adds __typename to results, Hasura rejects it when a fetched row is sent back in a mutation
  const link = ApolloLink.from([new RemoveTypenameFromVariablesLink(), httpAuth, httpL]);
  return {
    link,
    cache: new InMemoryCache({
      resultCaching: true
    })
  };
}
